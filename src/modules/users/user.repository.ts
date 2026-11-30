import { prisma } from '@/infrastructure/postgres/client';
import { User, UserProfile } from '@prisma/client';

export interface UserWithProfile extends User {
  profile: UserProfile | null;
}

export class UserRepository {
  async findByEmail(email: string): Promise<UserWithProfile | null> {
    return prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      include: { profile: true },
    });
  }

  async findByUsername(username: string): Promise<UserWithProfile | null> {
    const profile = await prisma.userProfile.findUnique({
      where: { username: username.toLowerCase() },
      include: { user: true },
    });
    if (!profile) return null;
    return {
      ...profile.user,
      profile,
    };
  }

  async findById(id: string): Promise<UserWithProfile | null> {
    return prisma.user.findUnique({
      where: { id },
      include: { profile: true },
    });
  }

  async create(data: {
    email: string;
    passwordHash: string;
    fullName: string;
    username: string;
    timeZone?: string;
  }): Promise<UserWithProfile> {
    return prisma.user.create({
      data: {
        email: data.email.toLowerCase(),
        passwordHash: data.passwordHash,
        role: 'HOST',
        profile: {
          create: {
            fullName: data.fullName,
            username: data.username.toLowerCase(),
            timeZone: data.timeZone || 'UTC',
          },
        },
      },
      include: { profile: true },
    });
  }

  async updateProfile(
    userId: string,
    data: {
      fullName?: string;
      bio?: string;
      profileImage?: string;
      timeZone?: string;
    }
  ): Promise<UserProfile> {
    return prisma.userProfile.update({
      where: { userId },
      data,
    });
  }
}

export const userRepository = new UserRepository();
