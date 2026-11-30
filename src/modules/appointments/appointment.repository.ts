import { prisma } from '@/infrastructure/postgres/client';
import { AppointmentType } from '@prisma/client';
import { CreateAppointmentTypeInput, UpdateAppointmentTypeInput } from './appointment.types';

export class AppointmentRepository {
  async findById(id: string): Promise<AppointmentType | null> {
    return prisma.appointmentType.findUnique({
      where: { id },
    });
  }

  async findByUserIdAndSlug(userId: string, slug: string): Promise<AppointmentType | null> {
    return prisma.appointmentType.findUnique({
      where: {
        userId_slug: {
          userId,
          slug,
        },
      },
    });
  }

  async findByUserId(userId: string, activeOnly = false): Promise<AppointmentType[]> {
    return prisma.appointmentType.findMany({
      where: {
        userId,
        ...(activeOnly ? { isActive: true } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(userId: string, slug: string, data: CreateAppointmentTypeInput): Promise<AppointmentType> {
    return prisma.appointmentType.create({
      data: {
        userId,
        slug,
        title: data.title,
        description: data.description,
        duration: data.duration,
        locationType: data.locationType,
        locationValue: data.locationValue,
        color: data.color,
        isActive: data.isActive,
      },
    });
  }

  async update(id: string, data: UpdateAppointmentTypeInput): Promise<AppointmentType> {
    return prisma.appointmentType.update({
      where: { id },
      data,
    });
  }

  async delete(id: string): Promise<AppointmentType> {
    return prisma.appointmentType.delete({
      where: { id },
    });
  }
}

export const appointmentRepository = new AppointmentRepository();
