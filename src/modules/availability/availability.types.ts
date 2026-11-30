import { z } from 'zod';

export const AvailabilityBreakSchema = z.object({
  id: z.string().optional(),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Format HH:mm'),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Format HH:mm'),
  name: z.string().optional(),
});

export const AvailabilityRuleInputSchema = z.object({
  id: z.string().optional(),
  dayOfWeek: z.number().int().min(0).max(6),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Format HH:mm'),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Format HH:mm'),
  bufferBefore: z.number().int().min(0).default(0),
  bufferAfter: z.number().int().min(0).default(10),
  minNoticeHours: z.number().int().min(0).default(2),
  maxWindowDays: z.number().int().min(1).default(60),
  isActive: z.boolean().default(true),
  breaks: z.array(AvailabilityBreakSchema).default([]),
});

export const UpdateWeeklyScheduleSchema = z.object({
  rules: z.array(AvailabilityRuleInputSchema),
  timeZone: z.string().optional(),
});

export const CreateUnavailableDateSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  reason: z.string().optional(),
});

export interface TimeSlot {
  startTime: string; // ISO string
  endTime: string;   // ISO string
  formattedTime: string; // "09:00 AM"
  available: boolean;
}
