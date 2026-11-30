import { z } from 'zod';

export const AppointmentCancelledDataSchema = z.object({
  bookingId: z.string(),
  hostId: z.string(),
  guestEmail: z.string().email(),
  guestName: z.string().optional(),
  appointmentTypeId: z.string(),
  appointmentTitle: z.string().optional(),
  startTime: z.string(), // ISO string
  endTime: z.string(),   // ISO string
  cancellationReason: z.string().nullable().optional(),
});

export const AppointmentCancelledEventSchema = z.object({
  eventId: z.string(),
  eventType: z.literal('appointment.cancelled'),
  eventVersion: z.literal(1),
  occurredAt: z.string(),
  data: AppointmentCancelledDataSchema,
});

export type AppointmentCancelledData = z.infer<typeof AppointmentCancelledDataSchema>;
export type AppointmentCancelledEvent = z.infer<typeof AppointmentCancelledEventSchema>;

export const APPOINTMENT_CANCELLED_TOPIC = 'appointment-cancelled';
