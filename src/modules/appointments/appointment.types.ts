import { z } from 'zod';

export const CreateAppointmentTypeSchema = z.object({
  title: z.string().min(2, 'Title must be at least 2 characters').max(100),
  description: z.string().max(1000).optional(),
  duration: z.number().int().min(5, 'Minimum 5 minutes').max(720, 'Maximum 12 hours'),
  locationType: z.enum(['LINK', 'IN_PERSON', 'PHONE']).default('LINK'),
  locationValue: z.string().optional().nullable(),
  color: z.string().regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Invalid hex color').default('#2563eb'),
  isActive: z.boolean().default(true),
});

export const UpdateAppointmentTypeSchema = CreateAppointmentTypeSchema.partial();

export type CreateAppointmentTypeInput = z.infer<typeof CreateAppointmentTypeSchema>;
export type UpdateAppointmentTypeInput = z.infer<typeof UpdateAppointmentTypeSchema>;
