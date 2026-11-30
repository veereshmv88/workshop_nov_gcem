import dotenv from 'dotenv';
dotenv.config();

import { prisma } from '../src/infrastructure/postgres/client';
import { valkey } from '../src/infrastructure/valkey/client';
import { kafkaClient } from '../src/infrastructure/kafka/client';

async function verifyAllAivenServices() {
  console.log('\n======================================================');
  console.log('🔗 VERIFYING LIVE AIVEN CONNECTIONS');
  console.log('======================================================\n');

  // 1. Test Aiven PostgreSQL
  console.log('[1/3] Testing Live Aiven PostgreSQL...');
  try {
    const userCount = await prisma.user.count();
    const appointmentCount = await prisma.appointmentType.count();
    console.log(`✅ Aiven PostgreSQL Connected! Found ${userCount} users and ${appointmentCount} appointment types.`);
  } catch (err: any) {
    console.error('❌ Aiven PostgreSQL connection failed:', err.message);
  }

  // 2. Test Aiven Valkey
  console.log('\n[2/3] Testing Live Aiven Valkey...');
  try {
    const testKey = `aiven_test_${Date.now()}`;
    await valkey.set(testKey, 'valkey_is_working', 'EX', 60);
    const val = await valkey.get(testKey);
    await valkey.del(testKey);

    if (val === 'valkey_is_working') {
      console.log('✅ Aiven Valkey TLS Connected & Verified (Atomic SET / GET / DEL functional)!');
    } else {
      console.warn('⚠️ Aiven Valkey response mismatch:', val);
    }
  } catch (err: any) {
    console.error('❌ Aiven Valkey connection failed:', err.message);
  }

  // 3. Test Aiven Kafka
  console.log('\n[3/3] Testing Live Aiven Kafka...');
  try {
    const kafka = kafkaClient.getKafkaInstance();
    if (!kafka) {
      throw new Error('Kafka client not initialized');
    }

    const admin = kafka.admin();
    await admin.connect();
    console.log('⚡ Connected to Aiven Kafka Admin Client!');

    const existingTopics = await admin.listTopics();
    console.log('Current topics on Aiven Kafka cluster:', existingTopics);

    // Create appointment-created and appointment-cancelled topics if not existing
    const requiredTopics = ['appointment-created', 'appointment-cancelled'];
    const topicsToCreate = requiredTopics
      .filter((t) => !existingTopics.includes(t))
      .map((t) => ({ topic: t, numPartitions: 1, replicationFactor: 1 }));

    if (topicsToCreate.length > 0) {
      console.log('Creating required Kafka topics on Aiven cluster:', topicsToCreate.map((t) => t.topic));
      await admin.createTopics({
        topics: topicsToCreate,
        waitForLeaders: true,
      });
      console.log('✅ Topics successfully created on Aiven Kafka!');
    } else {
      console.log('✅ Topics already present on Aiven Kafka cluster!');
    }

    await admin.disconnect();

    // Test Kafka Producer
    const producer = await kafkaClient.getProducer();
    if (producer) {
      await producer.send({
        topic: 'appointment-created',
        messages: [
          {
            key: 'test-key',
            value: JSON.stringify({ ping: 'pong', timestamp: new Date().toISOString() }),
          },
        ],
      });
      console.log('✅ Message successfully published to Aiven Kafka topic [appointment-created]!');
    }
  } catch (err: any) {
    console.error('❌ Aiven Kafka verification error:', err.message);
  }

  console.log('\n======================================================');
  console.log('🎉 LIVE AIVEN CONNECTIONS VERIFICATION FINISHED');
  console.log('======================================================\n');
}

verifyAllAivenServices()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
