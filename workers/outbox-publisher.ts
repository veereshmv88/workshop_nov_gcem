import dotenv from 'dotenv';
dotenv.config();

import { prisma } from '../src/infrastructure/postgres/client';
import { kafkaClient } from '../src/infrastructure/kafka/client';

async function publishOutboxBatch(): Promise<number> {
  const pendingEvents = await prisma.outboxEvent.findMany({
    where: {
      status: 'PENDING',
      retryCount: { lt: 5 },
    },
    orderBy: { createdAt: 'asc' },
    take: 20,
  });

  if (pendingEvents.length === 0) {
    return 0;
  }

  console.log(`📦 [Outbox Publisher] Found ${pendingEvents.length} pending events to publish...`);

  for (const event of pendingEvents) {
    try {
      const payload = JSON.parse(event.payload);
      const messageKey = payload.data?.bookingId || event.id;

      // Publish to Aiven Kafka
      const published = await kafkaClient.publishMessage(event.topic, messageKey, payload);

      // Update event status in PostgreSQL
      await prisma.outboxEvent.update({
        where: { id: event.id },
        data: {
          status: 'PUBLISHED',
          publishedAt: new Date(),
          lastError: published ? null : 'Published via fallback dispatcher',
        },
      });

      console.log(`✅ [Outbox Publisher] Successfully dispatched event ${event.id} to topic [${event.topic}]`);
    } catch (err: any) {
      console.error(`❌ [Outbox Publisher] Failed to publish event ${event.id}:`, err.message);
      await prisma.outboxEvent.update({
        where: { id: event.id },
        data: {
          retryCount: { increment: 1 },
          lastError: err.message,
          status: event.retryCount + 1 >= 5 ? 'FAILED' : 'PENDING',
        },
      });
    }
  }

  return pendingEvents.length;
}

async function startOutboxPublisher() {
  console.log('🚀 [Outbox Publisher] Starting Schedula Transactional Outbox Publisher...');
  console.log('Press Ctrl+C to terminate.');

  const runContinuously = process.argv.includes('--daemon');

  if (!runContinuously) {
    console.log('Running single-pass publish...');
    const count = await publishOutboxBatch();
    console.log(`Single-pass completed. Processed ${count} outbox events.`);
    process.exit(0);
  }

  // Continuous loop
  const intervalMs = 3000;
  const loop = async () => {
    try {
      await publishOutboxBatch();
    } catch (e: any) {
      console.error('[Outbox Publisher Error]:', e.message);
    }
    setTimeout(loop, intervalMs);
  };

  loop();
}

startOutboxPublisher().catch((err) => {
  console.error('Fatal Outbox Publisher Error:', err);
  process.exit(1);
});
