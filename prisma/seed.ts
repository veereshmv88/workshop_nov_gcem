import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding...');

  // Clean existing seed data safely if needed
  await prisma.notificationLog.deleteMany();
  await prisma.outboxEvent.deleteMany();
  await prisma.bookingHistory.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.unavailableDate.deleteMany();
  await prisma.availabilityBreak.deleteMany();
  await prisma.availabilityRule.deleteMany();
  await prisma.appointmentType.deleteMany();
  await prisma.userProfile.deleteMany();
  await prisma.user.deleteMany();

  // 1. Create Demo Host User
  const passwordHash = await bcrypt.hash('password123', 10);
  const host = await prisma.user.create({
    data: {
      email: 'demo@schedula.app',
      passwordHash,
      role: 'HOST',
      profile: {
        create: {
          fullName: 'Alex Vance',
          username: 'demo',
          bio: 'Staff Solutions Architect & Distributed Systems Engineer. Open for consultations, architecture reviews, and mentorship.',
          profileImage: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=256&q=80',
          timeZone: 'Asia/Kolkata',
        },
      },
    },
    include: {
      profile: true,
    },
  });

  console.log(`Created host: ${host.email} (@${host.profile?.username})`);

  // 2. Create Appointment Types
  const apt1 = await prisma.appointmentType.create({
    data: {
      userId: host.id,
      title: 'Quick Sync & Consultation',
      slug: 'quick-sync',
      description: 'A 15-minute introductory meeting or rapid technical troubleshooting consultation.',
      duration: 15,
      locationType: 'LINK',
      locationValue: 'https://meet.google.com/sch-sync-15m',
      color: '#10b981', // emerald
      isActive: true,
    },
  });

  const apt2 = await prisma.appointmentType.create({
    data: {
      userId: host.id,
      title: 'Technical Consultation & Advisory',
      slug: 'technical-consultation',
      description: 'Comprehensive 30-minute consultation on system architecture, database optimization, and cloud services.',
      duration: 30,
      locationType: 'LINK',
      locationValue: 'https://meet.google.com/sch-tech-30m',
      color: '#2563eb', // blue
      isActive: true,
    },
  });

  const apt3 = await prisma.appointmentType.create({
    data: {
      userId: host.id,
      title: 'Full Architecture Review',
      slug: 'architecture-review',
      description: 'In-depth 60-minute deep-dive review of system diagrams, event-driven pipelines, and scaling bottlenecks.',
      duration: 60,
      locationType: 'LINK',
      locationValue: 'https://meet.google.com/sch-arch-60m',
      color: '#8b5cf6', // purple
      isActive: true,
    },
  });

  console.log(`Created 3 appointment types: ${apt1.title}, ${apt2.title}, ${apt3.title}`);

  // 3. Create Availability Rules (Monday to Friday: 09:00 - 17:00, Lunch break: 12:30 - 13:30)
  for (let day = 1; day <= 5; day++) {
    await prisma.availabilityRule.create({
      data: {
        userId: host.id,
        dayOfWeek: day,
        startTime: '09:00',
        endTime: '17:00',
        bufferBefore: 5,
        bufferAfter: 15,
        minNoticeHours: 2,
        maxWindowDays: 60,
        isActive: true,
        breaks: {
          create: [
            {
              startTime: '12:30',
              endTime: '13:30',
              name: 'Lunch Break',
            },
          ],
        },
      },
    });
  }

  console.log('Created standard availability rules for Monday-Friday');

  // 4. Create an unavailable date (e.g., Company Holiday next week)
  const holidayDate = new Date();
  holidayDate.setDate(holidayDate.getDate() + 7);
  await prisma.unavailableDate.create({
    data: {
      userId: host.id,
      date: new Date(Date.UTC(holidayDate.getFullYear(), holidayDate.getMonth(), holidayDate.getDate())),
      reason: 'Architecture Summit & Conference Day',
    },
  });

  // 5. Create Sample Existing Booking
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const bookingStart = new Date(Date.UTC(tomorrow.getFullYear(), tomorrow.getMonth(), tomorrow.getDate(), 10, 0, 0));
  const bookingEnd = new Date(bookingStart.getTime() + 30 * 60 * 1000);

  const sampleBooking = await prisma.booking.create({
    data: {
      hostId: host.id,
      appointmentTypeId: apt2.id,
      guestName: 'Sarah Jenkins',
      guestEmail: 'sarah.jenkins@techcorp.io',
      guestNotes: 'Looking forward to discussing Kafka event streaming architectures and outbox patterns.',
      guestTimeZone: 'Asia/Kolkata',
      startTime: bookingStart,
      endTime: bookingEnd,
      status: 'CONFIRMED',
      meetingLink: apt2.locationValue,
      history: {
        create: [
          {
            action: 'CREATED',
            newStatus: 'CONFIRMED',
            changedBy: 'GUEST',
            reason: 'Booking confirmed via public scheduler.',
          },
        ],
      },
    },
  });

  console.log(`Created sample confirmed booking with ${sampleBooking.guestName}`);
  console.log('✅ Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
