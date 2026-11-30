import { prisma } from '@/infrastructure/postgres/client';
import { AvailabilityRule, AvailabilityBreak, UnavailableDate } from '@prisma/client';
import { AvailabilityRuleInputSchema } from './availability.types';
import { z } from 'zod';

export type AvailabilityRuleWithBreaks = AvailabilityRule & {
  breaks: AvailabilityBreak[];
};

export class AvailabilityRepository {
  async getRulesByUserId(userId: string): Promise<AvailabilityRuleWithBreaks[]> {
    return prisma.availabilityRule.findMany({
      where: { userId },
      include: { breaks: true },
      orderBy: { dayOfWeek: 'asc' },
    });
  }

  async getRuleByDay(userId: string, dayOfWeek: number): Promise<AvailabilityRuleWithBreaks | null> {
    return prisma.availabilityRule.findFirst({
      where: {
        userId,
        dayOfWeek,
        isActive: true,
      },
      include: { breaks: true },
    });
  }

  async setWeeklySchedule(
    userId: string,
    rules: z.infer<typeof AvailabilityRuleInputSchema>[]
  ): Promise<AvailabilityRuleWithBreaks[]> {
    return prisma.$transaction(async (tx) => {
      // Delete existing rules and cascade breaks
      await tx.availabilityRule.deleteMany({
        where: { userId },
      });

      // Insert new rules
      for (const rule of rules) {
        await tx.availabilityRule.create({
          data: {
            userId,
            dayOfWeek: rule.dayOfWeek,
            startTime: rule.startTime,
            endTime: rule.endTime,
            bufferBefore: rule.bufferBefore,
            bufferAfter: rule.bufferAfter,
            minNoticeHours: rule.minNoticeHours,
            maxWindowDays: rule.maxWindowDays,
            isActive: rule.isActive,
            breaks: {
              create: rule.breaks.map((b) => ({
                startTime: b.startTime,
                endTime: b.endTime,
                name: b.name,
              })),
            },
          },
        });
      }

      return tx.availabilityRule.findMany({
        where: { userId },
        include: { breaks: true },
        orderBy: { dayOfWeek: 'asc' },
      });
    });
  }

  async getUnavailableDates(userId: string, startDate?: Date, endDate?: Date): Promise<UnavailableDate[]> {
    return prisma.unavailableDate.findMany({
      where: {
        userId,
        ...(startDate && endDate
          ? {
              date: {
                gte: startDate,
                lte: endDate,
              },
            }
          : {}),
      },
      orderBy: { date: 'asc' },
    });
  }

  async isDateUnavailable(userId: string, date: Date): Promise<boolean> {
    const startOfDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
    const existing = await prisma.unavailableDate.findFirst({
      where: {
        userId,
        date: startOfDay,
      },
    });
    return !!existing;
  }

  async addUnavailableDate(userId: string, dateStr: string, reason?: string): Promise<UnavailableDate> {
    const [year, month, day] = dateStr.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));

    return prisma.unavailableDate.upsert({
      where: {
        userId_date: {
          userId,
          date,
        },
      },
      create: {
        userId,
        date,
        reason,
      },
      update: {
        reason,
      },
    });
  }

  async removeUnavailableDate(userId: string, id: string): Promise<UnavailableDate> {
    return prisma.unavailableDate.delete({
      where: {
        id,
      },
    });
  }
}

export const availabilityRepository = new AvailabilityRepository();
