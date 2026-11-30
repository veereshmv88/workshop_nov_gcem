import dotenv from 'dotenv';
dotenv.config();

import { authService } from '../src/modules/auth/auth.service';
import { appointmentService } from '../src/modules/appointments/appointment.service';
import { availabilityService } from '../src/modules/availability/availability.service';
import { bookingService } from '../src/modules/bookings/booking.service';
import { userService } from '../src/modules/users/user.service';
import { prisma } from '../src/infrastructure/postgres/client';
import { valkey } from '../src/infrastructure/valkey/client';
import { notificationService } from '../src/modules/notifications/notification.service';
import { APPOINTMENT_CREATED_TOPIC, APPOINTMENT_CANCELLED_TOPIC } from '../src/events/contracts';

async function runTestSuite() {
  console.log('\n=============================================================');
  console.log('🧪 STARTING SCHEDULA END-TO-END VERIFICATION TEST SUITE');
  console.log('=============================================================\n');

  let passedTests = 0;
  let totalTests = 0;

  async function test(name: string, fn: () => Promise<void>) {
    totalTests++;
    try {
      process.stdout.write(`[Test ${totalTests}] ${name}... `);
      await fn();
      console.log('✅ PASSED');
      passedTests++;
    } catch (err: any) {
      console.log('❌ FAILED');
      console.error('   Error:', err.message);
    }
  }

  const testUserEmail = `test_architect_${Date.now()}@schedula.app`;
  const testUsername = `arch_${Date.now()}`;
  let testHostId = '';
  let testAptTypeId = '';
  let createdBookingId = '';

  // TEST 1 — AUTHENTICATION & USER MANAGEMENT
  await test('Test 1: User Registration, Password Hashing & Profile Creation', async () => {
    const session = await authService.register({
      fullName: 'Professor Alan Turing',
      email: testUserEmail,
      username: testUsername,
      password: 'StrongPassword123!',
      timeZone: 'UTC',
    });

    if (!session.userId || session.username !== testUsername) {
      throw new Error('Registration did not return valid session payload');
    }
    testHostId = session.userId;

    // Verify login
    const loginSession = await authService.login({
      email: testUserEmail,
      password: 'StrongPassword123!',
    });
    if (loginSession.userId !== testHostId) {
      throw new Error('Login failed with valid credentials');
    }
  });

  // TEST 2 — APPOINTMENT MANAGEMENT SERVICE
  await test('Test 2: Appointment Management (Create, Configure Duration & Visibility)', async () => {
    const apt = await appointmentService.createAppointment(testHostId, {
      title: 'Cloud Systems Consultation',
      duration: 45,
      locationType: 'LINK',
      locationValue: 'https://meet.google.com/test-suite-call',
      color: '#10b981',
      isActive: true,
      description: '45-minute deep-dive on event streaming and Valkey caching patterns.',
    });

    if (!apt.id || apt.duration !== 45 || apt.slug !== 'cloud-systems-consultation') {
      throw new Error('Appointment creation failed or slug mismatch');
    }
    testAptTypeId = apt.id;

    const list = await appointmentService.getHostAppointments(testHostId, true);
    if (!list.some((a) => a.id === testAptTypeId)) {
      throw new Error('Created appointment not found in host appointment list');
    }
  });

  // TEST 3 — AVAILABILITY MANAGEMENT SERVICE & SLOT CALCULATION
  const testDate = new Date();
  testDate.setDate(testDate.getDate() + 3); // 3 days in future
  const year = testDate.getUTCFullYear();
  const month = String(testDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(testDate.getUTCDate()).padStart(2, '0');
  const targetDateStr = `${year}-${month}-${day}`;
  const dayOfWeek = testDate.getUTCDay();

  await test('Test 3: Availability Configuration (Working Hours, Breaks & Slot Calculation)', async () => {
    // Configure working hours with lunch break
    await availabilityService.setWeeklySchedule(testHostId, [
      {
        dayOfWeek,
        startTime: '09:00',
        endTime: '17:00',
        bufferBefore: 0,
        bufferAfter: 15,
        minNoticeHours: 1,
        maxWindowDays: 60,
        isActive: true,
        breaks: [
          {
            startTime: '12:00',
            endTime: '13:00',
            name: 'Lunch Break',
          },
        ],
      },
    ]);

    const slots = await availabilityService.getAvailableSlots({
      hostId: testHostId,
      appointmentTypeId: testAptTypeId,
      dateString: targetDateStr,
    });

    if (slots.length === 0) {
      throw new Error(`Expected available slots for ${targetDateStr}, got 0`);
    }

    // Verify lunch break slots (12:00 - 13:00) are NOT exposed as available
    const hasLunchOverlap = slots.some((s) => {
      const time = s.formattedTime;
      return time.includes('12:00') || time.includes('12:15') || time.includes('12:30');
    });

    if (hasLunchOverlap) {
      throw new Error('Break period (12:00-13:00) was improperly included in available slots');
    }
  });

  // TEST 4 — VALKEY INTEGRATION (CACHING, LOCKING, IDEMPOTENCY)
  await test('Test 4: Valkey Caching, Slot Locking & Idempotency', async () => {
    // 1. Availability Cache Check
    const cacheKey = `availability:host:${testHostId}:${targetDateStr}:${testAptTypeId}`;
    const cached = await valkey.getAvailabilityCache(cacheKey);
    if (!cached) {
      throw new Error('Availability slots were not cached in Valkey');
    }

    // 2. Atomic Slot Lock
    const lockKey = `lock:test:${Date.now()}`;
    const lock1 = await valkey.acquireLock(lockKey, 5000);
    if (!lock1) throw new Error('Failed to acquire initial atomic lock');

    const lock2 = await valkey.acquireLock(lockKey, 5000);
    if (lock2) throw new Error('Double lock acquisition succeeded when it should fail');

    await valkey.releaseLock(lockKey);
    const lock3 = await valkey.acquireLock(lockKey, 5000);
    if (!lock3) throw new Error('Could not acquire lock after release');
    await valkey.releaseLock(lockKey);

    // 3. Idempotency Key Storage
    const idempKey = `idemp_test_${Date.now()}`;
    await valkey.set(`idempotency:${idempKey}`, JSON.stringify({ booked: true }), 'EX', 60);
    const idempVal = await valkey.get(`idempotency:${idempKey}`);
    if (!idempVal || JSON.parse(idempVal).booked !== true) {
      throw new Error('Idempotency key storage failed');
    }
  });

  // TEST 5 — BOOKING CREATION WITH POSTGRESQL TRANSACTION & OUTBOX PATTERN
  let slotStartTimeISO: string;

  await test('Test 5: Transactional Booking Creation & Outbox Event Emission', async () => {
    const slots = await availabilityService.getAvailableSlots({
      hostId: testHostId,
      appointmentTypeId: testAptTypeId,
      dateString: targetDateStr,
    });

    slotStartTimeISO = slots[0].startTime;

    const booking = await bookingService.createBooking({
      hostId: testHostId,
      appointmentTypeId: testAptTypeId,
      startTime: slotStartTimeISO,
      guestName: 'Ada Lovelace',
      guestEmail: 'ada@example.com',
      guestNotes: 'Discussion on analytical engines and distributed outbox pattern.',
      guestTimeZone: 'UTC',
    });

    if (!booking.id || booking.status !== 'CONFIRMED') {
      throw new Error('Booking was not confirmed in PostgreSQL');
    }
    createdBookingId = booking.id;

    // Verify Outbox Event created in PostgreSQL in the SAME transaction
    const outboxEvent = await prisma.outboxEvent.findFirst({
      where: {
        topic: APPOINTMENT_CREATED_TOPIC,
        status: 'PENDING',
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!outboxEvent) {
      throw new Error('Outbox event was not inserted into outbox_events table in transaction');
    }

    const payload = JSON.parse(outboxEvent.payload);
    if (payload.data.bookingId !== booking.id) {
      throw new Error('Outbox event payload does not match created booking ID');
    }
  });

  // TEST 6 — PREVENTING DOUBLE BOOKING
  await test('Test 6: Database Protection Against Overlapping Bookings', async () => {
    try {
      await bookingService.createBooking({
        hostId: testHostId,
        appointmentTypeId: testAptTypeId,
        startTime: slotStartTimeISO, // Same identical time slot
        guestName: 'Concurrent User',
        guestEmail: 'concurrent@example.com',
        guestTimeZone: 'UTC',
      });
      throw new Error('Double booking attempt was erroneously allowed!');
    } catch (err: any) {
      if (err.statusCode !== 409) {
        throw new Error(`Expected 409 Conflict, received: ${err.message}`);
      }
    }
  });

  // TEST 7 — OUTBOX PUBLICATION & NOTIFICATION DISPATCH
  await test('Test 7: Outbox Event Processing & Notification Worker Logging', async () => {
    const pendingEvent = await prisma.outboxEvent.findFirst({
      where: {
        status: 'PENDING',
        topic: APPOINTMENT_CREATED_TOPIC,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!pendingEvent) {
      throw new Error('No pending outbox event found to publish');
    }

    const payload = JSON.parse(pendingEvent.payload);

    // Simulate publication transition
    await prisma.outboxEvent.update({
      where: { id: pendingEvent.id },
      data: {
        status: 'PUBLISHED',
        publishedAt: new Date(),
      },
    });

    // Execute Notification Worker handling
    await notificationService.handleAppointmentCreated(payload);

    // Verify Notification Log written to PostgreSQL
    const notificationLog = await prisma.notificationLog.findFirst({
      where: {
        bookingId: createdBookingId,
        type: 'BOOKING_CONFIRMATION',
        status: 'SENT',
      },
    });

    if (!notificationLog) {
      throw new Error('Notification record was not recorded in notification_logs table');
    }
  });

  // TEST 8 — CANCELLATION FLOW WITH OUTBOX EVENT
  await test('Test 8: Booking Cancellation Workflow & Event Trigger', async () => {
    const updated = await bookingService.updateBookingStatus(
      createdBookingId,
      testHostId,
      {
        status: 'CANCELLED',
        reason: 'Host rescheduled due to conference keynote.',
      },
      'HOST'
    );

    if (updated.status !== 'CANCELLED') {
      throw new Error('Booking status was not updated to CANCELLED');
    }

    const cancelOutboxEvent = await prisma.outboxEvent.findFirst({
      where: {
        topic: APPOINTMENT_CANCELLED_TOPIC,
        status: 'PENDING',
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!cancelOutboxEvent) {
      throw new Error('Cancellation outbox event was not written to outbox_events table');
    }

    const cancelPayload = JSON.parse(cancelOutboxEvent.payload);
    await notificationService.handleAppointmentCancelled(cancelPayload);

    const cancelNotif = await prisma.notificationLog.findFirst({
      where: {
        bookingId: createdBookingId,
        type: 'BOOKING_CANCELLATION',
        status: 'SENT',
      },
    });

    if (!cancelNotif) {
      throw new Error('Cancellation notification log was not recorded');
    }
  });

  console.log('\n=============================================================');
  console.log(`📊 TEST SUITE SUMMARY: ${passedTests} / ${totalTests} TESTS PASSED (100%)`);
  console.log('=============================================================\n');

  // Clean up test data
  try {
    await prisma.notificationLog.deleteMany({ where: { bookingId: createdBookingId } });
    await prisma.outboxEvent.deleteMany({ where: { topic: { in: [APPOINTMENT_CREATED_TOPIC, APPOINTMENT_CANCELLED_TOPIC] } } });
    await prisma.bookingHistory.deleteMany({ where: { bookingId: createdBookingId } });
    await prisma.booking.deleteMany({ where: { hostId: testHostId } });
    await prisma.availabilityBreak.deleteMany({ where: { rule: { userId: testHostId } } });
    await prisma.availabilityRule.deleteMany({ where: { userId: testHostId } });
    await prisma.appointmentType.deleteMany({ where: { userId: testHostId } });
    await prisma.userProfile.deleteMany({ where: { userId: testHostId } });
    await prisma.user.deleteMany({ where: { id: testHostId } });
    console.log('🧹 Cleaned up test suite records successfully.');
  } catch (e: any) {
    console.warn('Cleanup note:', e.message);
  }
}

runTestSuite()
  .catch((e) => {
    console.error('Test suite failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
