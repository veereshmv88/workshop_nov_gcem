import Redis from 'ioredis';
import { env } from '@/config/env';

// In-memory fallback adapter for development/demonstration when remote Valkey instance is unavailable
class InMemoryValkeyFallback {
  private store: Map<string, { value: string; expiresAt?: number }> = new Map();

  async get(key: string): Promise<string | null> {
    const item = this.store.get(key);
    if (!item) return null;
    if (item.expiresAt && Date.now() > item.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return item.value;
  }

  async set(key: string, value: string, ...args: any[]): Promise<'OK' | null> {
    let ttlMs: number | undefined;
    let nx = false;

    for (let i = 0; i < args.length; i++) {
      const arg = String(args[i]).toUpperCase();
      if (arg === 'EX' && args[i + 1]) {
        ttlMs = Number(args[i + 1]) * 1000;
      } else if (arg === 'PX' && args[i + 1]) {
        ttlMs = Number(args[i + 1]);
      } else if (arg === 'NX') {
        nx = true;
      }
    }

    if (nx) {
      const existing = await this.get(key);
      if (existing !== null) {
        return null; // Lock / key already acquired
      }
    }

    this.store.set(key, {
      value,
      expiresAt: ttlMs ? Date.now() + ttlMs : undefined,
    });
    return 'OK';
  }

  async del(...keys: string[]): Promise<number> {
    let deleted = 0;
    for (const key of keys) {
      if (this.store.delete(key)) deleted++;
    }
    return deleted;
  }

  async keys(pattern: string): Promise<string[]> {
    const now = Date.now();
    const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$');
    const result: string[] = [];
    for (const [key, item] of this.store.entries()) {
      if (item.expiresAt && now > item.expiresAt) {
        this.store.delete(key);
        continue;
      }
      if (regex.test(key)) {
        result.push(key);
      }
    }
    return result;
  }

  async incr(key: string): Promise<number> {
    const item = await this.get(key);
    let val = item ? parseInt(item, 10) : 0;
    if (isNaN(val)) val = 0;
    val += 1;
    this.store.set(key, { value: String(val) });
    return val;
  }

  async expire(key: string, seconds: number): Promise<number> {
    const item = this.store.get(key);
    if (!item) return 0;
    item.expiresAt = Date.now() + seconds * 1000;
    return 1;
  }
}

class ValkeyService {
  private client: Redis | null = null;
  private fallback: InMemoryValkeyFallback = new InMemoryValkeyFallback();
  private isConnected = false;
  private warnedFallback = false;

  constructor() {
    this.initClient();
  }

  private initClient() {
    try {
      const url = env.VALKEY_URL;
      const redisOptions: any = {
        maxRetriesPerRequest: 1,
        enableReadyCheck: true,
        connectTimeout: 5000,
        retryStrategy: (times: number) => {
          if (times > 2) return null; // stop retrying to avoid spamming
          return Math.min(times * 100, 1000);
        },
      };

      if (url.startsWith('rediss://')) {
        redisOptions.tls = { rejectUnauthorized: false };
      }

      this.client = new Redis(url, redisOptions);

      this.client.on('connect', () => {
        this.isConnected = true;
        console.log('⚡ [Aiven Valkey] Successfully connected to Valkey instance at', url.replace(/:[^:]*@/, ':***@'));
      });

      this.client.on('error', (err) => {
        if (!this.warnedFallback) {
          console.warn('⚠️ [Aiven Valkey] Valkey server unreachable at configured VALKEY_URL. Using embedded in-memory fallback adapter.', err.message);
          this.warnedFallback = true;
        }
        this.isConnected = false;
      });
    } catch (e: any) {
      console.warn('⚠️ [Aiven Valkey] Initialization failed. Using in-memory fallback:', e.message);
      this.client = null;
    }
  }

  async get(key: string): Promise<string | null> {
    if (this.isConnected && this.client) {
      try {
        return await this.client.get(key);
      } catch {
        // fallback
      }
    }
    return this.fallback.get(key);
  }

  async set(key: string, value: string, ...args: any[]): Promise<'OK' | null> {
    if (this.isConnected && this.client) {
      try {
        return (await (this.client as any).set(key, value, ...args)) as 'OK' | null;
      } catch {
        // fallback
      }
    }
    return this.fallback.set(key, value, ...args);
  }

  async del(...keys: string[]): Promise<number> {
    if (this.isConnected && this.client) {
      try {
        return await this.client.del(...keys);
      } catch {
        // fallback
      }
    }
    return this.fallback.del(...keys);
  }

  async keys(pattern: string): Promise<string[]> {
    if (this.isConnected && this.client) {
      try {
        return await this.client.keys(pattern);
      } catch {
        // fallback
      }
    }
    return this.fallback.keys(pattern);
  }

  async incr(key: string): Promise<number> {
    if (this.isConnected && this.client) {
      try {
        return await this.client.incr(key);
      } catch {
        // fallback
      }
    }
    return this.fallback.incr(key);
  }

  async expire(key: string, seconds: number): Promise<number> {
    if (this.isConnected && this.client) {
      try {
        return await this.client.expire(key, seconds);
      } catch {
        // fallback
      }
    }
    return this.fallback.expire(key, seconds);
  }

  // Helper: Acquire atomic lock with TTL in milliseconds
  async acquireLock(lockKey: string, ttlMs = 15000): Promise<boolean> {
    const result = await this.set(lockKey, 'locked', 'PX', ttlMs, 'NX');
    return result === 'OK';
  }

  // Helper: Release lock
  async releaseLock(lockKey: string): Promise<void> {
    await this.del(lockKey);
  }

  // Helper: Cache availability
  async setAvailabilityCache(key: string, data: any, ttlSeconds = 300): Promise<void> {
    await this.set(key, JSON.stringify(data), 'EX', ttlSeconds);
  }

  // Helper: Get cached availability
  async getAvailabilityCache<T>(key: string): Promise<T | null> {
    const cached = await this.get(key);
    if (!cached) return null;
    try {
      return JSON.parse(cached) as T;
    } catch {
      return null;
    }
  }

  // Helper: Invalidate availability cache by pattern
  async invalidateAvailability(hostId: string): Promise<void> {
    const pattern = `availability:host:${hostId}:*`;
    const matchingKeys = await this.keys(pattern);
    if (matchingKeys.length > 0) {
      await this.del(...matchingKeys);
    }
  }

  isUsingRealValkey(): boolean {
    return this.isConnected;
  }
}

export const valkey = new ValkeyService();
