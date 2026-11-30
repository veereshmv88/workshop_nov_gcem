import { z } from 'zod';

export const CreateBookingSchema = z.object({
  hostId: z.string().uuid('Invalid host ID'),
  appointmentTypeId: z.string().uuid('Invalid appointment type ID'),
  startTime: z.string().datetime({ message: 'Invalid start time ISO format' }),
  guestName: z.string().min(2, 'Guest name is required'),
  guestEmail: z.string().email('Valid guest email is required'),
  guestNotes: z.string().max(1000).optional(),
  guestTimeZone: z.string().default('UTC'),
});

export const UpdateBookingStatusSchema = z.object({
  status: z.enum(['CONFIRMED', 'CANCELLED', 'COMPLETED']),
  reason: z.string().optional(),
});

export type CreateBookingInput = z.infer<typeof CreateBookingSchema>;
export type UpdateBookingStatusInput = z.infer<typeof UpdateBookingStatusSchema>;
