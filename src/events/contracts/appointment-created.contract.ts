import { z } from 'zod';

export const AppointmentCreatedDataSchema = z.object({
  bookingId: z.string(),
  hostId: z.string(),
  guestEmail: z.string().email(),
  guestName: z.string().optional(),
  appointmentTypeId: z.string(),
  appointmentTitle: z.string().optional(),
  startTime: z.string(), // ISO string
  endTime: z.string(),   // ISO string
  meetingLink: z.string().nullable().optional(),
});

export const AppointmentCreatedEventSchema = z.object({
  eventId: z.string(),
  eventType: z.literal('appointment.created'),
  eventVersion: z.literal(1),
  occurredAt: z.string(),
  data: AppointmentCreatedDataSchema,
});

export type AppointmentCreatedData = z.infer<typeof AppointmentCreatedDataSchema>;
export type AppointmentCreatedEvent = z.infer<typeof AppointmentCreatedEventSchema>;

export const APPOINTMENT_CREATED_TOPIC = 'appointment-created';
