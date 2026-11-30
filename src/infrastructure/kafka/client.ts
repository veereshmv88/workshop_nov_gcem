import { Kafka, Producer, Consumer, logLevel } from 'kafkajs';
import { env } from '@/config/env';
import fs from 'fs';
import path from 'path';

class KafkaInfrastructure {
  private kafka: Kafka | null = null;
  private producer: Producer | null = null;
  private isProducerConnected = false;

  constructor() {
    this.initKafka();
  }

  private initKafka() {
    try {
      const brokers = env.KAFKA_BROKERS.split(',').map((b) => b.trim());
      const isAiven = brokers.some((b) => b.includes('aivencloud.com'));
      const isSsl = env.KAFKA_SSL === 'true' || isAiven;

      let ca: string[] | undefined;
      if (env.KAFKA_CA_CERT) {
        ca = [env.KAFKA_CA_CERT.replace(/\\n/g, '\n')];
      } else {
        const certPath = env.KAFKA_CA_CERT_PATH
          ? path.isAbsolute(env.KAFKA_CA_CERT_PATH)
            ? env.KAFKA_CA_CERT_PATH
            : path.join(process.cwd(), env.KAFKA_CA_CERT_PATH)
          : path.join(process.cwd(), 'certs', 'ca.pem');

        if (fs.existsSync(certPath)) {
          ca = [fs.readFileSync(certPath, 'utf-8')];
        }
      }

      const saslConfig: any =
        env.KAFKA_USERNAME && env.KAFKA_PASSWORD
          ? {
              mechanism: 'scram-sha-512',
              username: env.KAFKA_USERNAME,
              password: env.KAFKA_PASSWORD,
            }
          : undefined;

      const sslConfig: any = isSsl
        ? {
            rejectUnauthorized: false,
            ca,
          }
        : false;

      this.kafka = new Kafka({
        clientId: env.KAFKA_CLIENT_ID,
        brokers,
        ssl: sslConfig,
        sasl: saslConfig,
        logLevel: logLevel.NOTHING,
        connectionTimeout: 10000,
        retry: {
          initialRetryTime: 300,
          retries: 5,
        },
      });

      console.log('⚡ [Aiven Kafka] Configured client with brokers:', brokers.join(', '));
    } catch (err: any) {
      console.warn('⚠️ [Aiven Kafka] Failed to initialize KafkaJS instance:', err.message);
      this.kafka = null;
    }
  }

  getKafkaInstance(): Kafka | null {
    return this.kafka;
  }

  async getProducer(): Promise<Producer | null> {
    if (this.producer && this.isProducerConnected) {
      return this.producer;
    }

    if (!this.kafka) return null;

    try {
      this.producer = this.kafka.producer({
        allowAutoTopicCreation: true,
      });

      await this.producer.connect();
      this.isProducerConnected = true;
      console.log('⚡ [Aiven Kafka] Producer successfully connected to Aiven Kafka brokers!');
      return this.producer;
    } catch (err: any) {
      console.warn('⚠️ [Aiven Kafka] Producer could not connect to brokers:', err.message);
      this.isProducerConnected = false;
      return null;
    }
  }

  async publishMessage(topic: string, key: string, payload: any): Promise<boolean> {
    const producer = await this.getProducer();
    if (!producer) {
      console.log(`[Kafka Fallback Log] Published to topic [${topic}] (key: ${key}):`, JSON.stringify(payload).slice(0, 100) + '...');
      return false;
    }

    try {
      await producer.send({
        topic,
        messages: [
          {
            key,
            value: JSON.stringify(payload),
            timestamp: Date.now().toString(),
          },
        ],
      });
      return true;
    } catch (err: any) {
      console.error(`❌ [Aiven Kafka] Failed to publish message to topic ${topic}:`, err.message);
      throw err;
    }
  }

  createConsumer(groupId = 'notification-service'): Consumer | null {
    if (!this.kafka) return null;
    try {
      return this.kafka.consumer({
        groupId,
        sessionTimeout: 30000,
        heartbeatInterval: 3000,
      });
    } catch (err: any) {
      console.warn('⚠️ [Aiven Kafka] Failed to create consumer:', err.message);
      return null;
    }
  }

  async disconnectProducer(): Promise<void> {
    if (this.producer && this.isProducerConnected) {
      await this.producer.disconnect();
      this.isProducerConnected = false;
    }
  }
}

export const kafkaClient = new KafkaInfrastructure();
