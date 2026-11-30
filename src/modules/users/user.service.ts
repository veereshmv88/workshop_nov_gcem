import { userRepository, UserWithProfile } from './user.repository';
import { valkey } from '@/infrastructure/valkey/client';
import { NotFoundError, AppError } from '@/shared/errors/app-error';

export class UserService {
  async getProfileByUsername(username: string): Promise<UserWithProfile> {
    const cacheKey = `profile:username:${username.toLowerCase()}`;
    const cached = await valkey.get(cacheKey);

    if (cached) {
      try {
        return JSON.parse(cached);
      } catch {
        // continue to DB query
      }
    }

    const user = await userRepository.findByUsername(username);
    if (!user) {
      throw new NotFoundError(`Host with username "${username}" not found`);
    }

    // Cache profile for 10 minutes in Valkey
    await valkey.set(cacheKey, JSON.stringify(user), 'EX', 600);
    return user;
  }

  async getProfileById(userId: string): Promise<UserWithProfile> {
    const cacheKey = `profile:user:${userId}`;
    const cached = await valkey.get(cacheKey);

    if (cached) {
      try {
        return JSON.parse(cached);
      } catch {
        // continue to DB query
      }
    }

    const user = await userRepository.findById(userId);
    if (!user) {
      throw new NotFoundError('User not found');
    }

    await valkey.set(cacheKey, JSON.stringify(user), 'EX', 600);
    return user;
  }

  async updateProfile(
    userId: string,
    data: { fullName?: string; bio?: string; profileImage?: string; timeZone?: string }
  ) {
    const existing = await userRepository.findById(userId);
    if (!existing) {
      throw new NotFoundError('User not found');
    }

    const updated = await userRepository.updateProfile(userId, data);

    // Invalidate Valkey cache for this profile
    await valkey.del(`profile:user:${userId}`);
    if (existing.profile?.username) {
      await valkey.del(`profile:username:${existing.profile.username.toLowerCase()}`);
    }

    return updated;
  }
}

export const userService = new UserService();
