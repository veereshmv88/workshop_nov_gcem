import bcrypt from 'bcryptjs';
import { userRepository } from '../users/user.repository';
import { RegisterInput, LoginInput, AuthSession } from './auth.types';
import { ConflictError, UnauthorizedError } from '@/shared/errors/app-error';
import { prisma } from '@/infrastructure/postgres/client';

export class AuthService {
  async register(input: RegisterInput): Promise<AuthSession> {
    const existingEmail = await userRepository.findByEmail(input.email);
    if (existingEmail) {
      throw new ConflictError('A user with this email address already exists');
    }

    const existingUsername = await userRepository.findByUsername(input.username);
    if (existingUsername) {
      throw new ConflictError('This username is already taken. Please choose another');
    }

    const passwordHash = await bcrypt.hash(input.password, 10);

    const user = await userRepository.create({
      email: input.email,
      passwordHash,
      fullName: input.fullName,
      username: input.username,
      timeZone: input.timeZone,
    });

    // Automatically seed default starter appointment types & availability
    try {
      await prisma.appointmentType.createMany({
        data: [
          {
            userId: user.id,
            title: '30-Minute Consultation',
            slug: '30-min-consultation',
            description: 'One-on-one consultation and advisory meeting.',
            duration: 30,
            locationType: 'LINK',
            locationValue: 'https://meet.google.com/schedula-meet',
            color: '#2563eb',
            isActive: true,
          },
          {
            userId: user.id,
            title: 'Quick 15-Minute Sync',
            slug: '15-min-sync',
            description: 'Rapid alignment and intro sync.',
            duration: 15,
            locationType: 'LINK',
            locationValue: 'https://meet.google.com/schedula-sync',
            color: '#10b981',
            isActive: true,
          },
        ],
      });

      // Default Mon-Fri schedule
      for (let day = 1; day <= 5; day++) {
        await prisma.availabilityRule.create({
          data: {
            userId: user.id,
            dayOfWeek: day,
            startTime: '09:00',
            endTime: '17:00',
            bufferBefore: 0,
            bufferAfter: 10,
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
    } catch (e) {
      console.warn('Auto-provisioning default starter appointments skipped:', e);
    }

    return {
      userId: user.id,
      email: user.email,
      username: user.profile?.username || input.username,
      fullName: user.profile?.fullName || input.fullName,
      role: user.role,
    };
  }

  async login(input: LoginInput): Promise<AuthSession> {
    const user = await userRepository.findByEmail(input.email);
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const isMatch = await bcrypt.compare(input.password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedError('Invalid email or password');
    }

    return {
      userId: user.id,
      email: user.email,
      username: user.profile?.username || '',
      fullName: user.profile?.fullName || '',
      role: user.role,
    };
  }
}

export const authService = new AuthService();
