import { appointmentRepository } from './appointment.repository';
import { CreateAppointmentTypeInput, UpdateAppointmentTypeInput } from './appointment.types';
import { NotFoundError, ForbiddenError, ConflictError } from '@/shared/errors/app-error';
import { valkey } from '@/infrastructure/valkey/client';

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export class AppointmentService {
  async getHostAppointments(userId: string, activeOnly = false) {
    return appointmentRepository.findByUserId(userId, activeOnly);
  }

  async getAppointmentById(id: string) {
    const appointment = await appointmentRepository.findById(id);
    if (!appointment) {
      throw new NotFoundError('Appointment type not found');
    }
    return appointment;
  }

  async createAppointment(userId: string, input: CreateAppointmentTypeInput) {
    let baseSlug = slugify(input.title);
    if (!baseSlug) baseSlug = 'appointment';
    let slug = baseSlug;
    let counter = 1;

    while (await appointmentRepository.findByUserIdAndSlug(userId, slug)) {
      slug = `${baseSlug}-${counter++}`;
    }

    const created = await appointmentRepository.create(userId, slug, input);

    // Invalidate cached availability in Valkey
    await valkey.invalidateAvailability(userId);

    return created;
  }

  async updateAppointment(userId: string, id: string, input: UpdateAppointmentTypeInput) {
    const existing = await appointmentRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Appointment type not found');
    }

    if (existing.userId !== userId) {
      throw new ForbiddenError('You do not have permission to modify this appointment type');
    }

    const updated = await appointmentRepository.update(id, input);

    // Invalidate cached availability in Valkey
    await valkey.invalidateAvailability(userId);

    return updated;
  }

  async deleteAppointment(userId: string, id: string) {
    const existing = await appointmentRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Appointment type not found');
    }

    if (existing.userId !== userId) {
      throw new ForbiddenError('You do not have permission to delete this appointment type');
    }

    const deleted = await appointmentRepository.delete(id);

    // Invalidate cached availability in Valkey
    await valkey.invalidateAvailability(userId);

    return deleted;
  }
}

export const appointmentService = new AppointmentService();
