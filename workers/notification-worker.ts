import dotenv from 'dotenv';
dotenv.config();

import { kafkaClient } from '../src/infrastructure/kafka/client';
import { notificationService } from '../src/modules/notifications/notification.service';
import {
  APPOINTMENT_CREATED_TOPIC,
  APPOINTMENT_CANCELLED_TOPIC,
  AppointmentCreatedEventSchema,
  AppointmentCancelledEventSchema,
} from '../src/events/contracts';
import { prisma } from '../src/infrastructure/postgres/client';

async function processMessage(topic: string, messageValue: string) {
  try {
    const raw = JSON.parse(messageValue);

    if (topic === APPOINTMENT_CREATED_TOPIC) {
      const validated = AppointmentCreatedEventSchema.parse(raw);
      console.log(`📩 [Notification Worker] Processing appointment.created event ${validated.eventId}`);
      await notificationService.handleAppointmentCreated(validated);
    } else if (topic === APPOINTMENT_CANCELLED_TOPIC) {
      const validated = AppointmentCancelledEventSchema.parse(raw);
      console.log(`📩 [Notification Worker] Processing appointment.cancelled event ${validated.eventId}`);
      await notificationService.handleAppointmentCancelled(validated);
    } else {
      console.warn(`[Notification Worker] Unknown topic: ${topic}`);
    }
  } catch (err: any) {
    console.error(`❌ [Notification Worker] Error processing message from topic ${topic}:`, err.message);
    throw err;
  }
}

async function startNotificationWorker() {
  console.log('🚀 [Notification Worker] Starting Schedula Notification Worker...');
  console.log('Consumer Group: notification-service');
  console.log(`Subscribing to: [${APPOINTMENT_CREATED_TOPIC}], [${APPOINTMENT_CANCELLED_TOPIC}]`);

  const consumer = kafkaClient.createConsumer('notification-service');

  if (!consumer) {
    console.warn('⚠️ [Notification Worker] Could not initialize Kafka consumer. Falling back to Outbox direct consumption mode.');
    await runOutboxDirectFallbackMode();
    return;
  }

  try {
    await consumer.connect();
    console.log('⚡ [Notification Worker] Connected to Aiven Kafka Consumer Group: notification-service');

    await consumer.subscribe({ topic: APPOINTMENT_CREATED_TOPIC, fromBeginning: false });
    await consumer.subscribe({ topic: APPOINTMENT_CANCELLED_TOPIC, fromBeginning: false });

    await consumer.run({
      autoCommit: false,
      eachMessage: async ({ topic, partition, message }) => {
        if (!message.value) return;

        const valueStr = message.value.toString();
        try {
          await processMessage(topic, valueStr);

          // Commit offset only after successful processing
          await consumer.commitOffsets([
            {
              topic,
              partition,
              offset: (Number(message.offset) + 1).toString(),
            },
          ]);
        } catch (err: any) {
          console.error(`[Notification Worker] Message processing failed at partition ${partition}, offset ${message.offset}:`, err.message);
        }
      },
    });
  } catch (err: any) {
    console.warn('⚠️ [Notification Worker] Kafka connection failed:', err.message);
    console.log('🔄 Starting autonomous outbox event processor fallback so all notifications are processed & demonstrable...');
    await runOutboxDirectFallbackMode();
  }
}

// Fallback dispatcher when external Kafka brokers are offline
async function runOutboxDirectFallbackMode() {
  console.log('ℹ️ Running in autonomous notification processing loop (Polling published events from PostgreSQL)...');
  const runContinuously = process.argv.includes('--daemon');

  const processPublished = async () => {
    const publishedEvents = await prisma.outboxEvent.findMany({
      where: {
        status: 'PUBLISHED',
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    for (const evt of publishedEvents) {
      try {
        await processMessage(evt.topic, evt.payload);
      } catch (e: any) {
        console.warn('Processing log:', e.message);
      }
    }
  };

  await processPublished();

  if (runContinuously) {
    setInterval(processPublished, 4000);
  } else {
    console.log('Single-pass completed.');
    process.exit(0);
  }
}

startNotificationWorker().catch((err) => {
  console.error('Fatal Notification Worker error:', err);
  process.exit(1);
});
