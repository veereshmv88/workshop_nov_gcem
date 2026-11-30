import { getCurrentSession } from '@/modules/auth/session';
import { prisma } from '@/infrastructure/postgres/client';
import { handleApiError, successResponse, UnauthorizedError } from '@/shared/errors/app-error';

export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    const session = await getCurrentSession();
    if (!session) throw new UnauthorizedError();

    // Check if user already has appointment types
    const count = await prisma.appointmentType.count({ where: { userId: session.userId } });
    if (count === 0) {
      await prisma.appointmentType.createMany({
        data: [
          {
            userId: session.userId,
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
            userId: session.userId,
            title: 'Technical Consultation & Advisory',
            slug: 'technical-consultation',
            description: 'System architecture review and technical deep dive.',
            duration: 45,
            locationType: 'LINK',
            locationValue: 'https://meet.google.com/schedula-tech',
            color: '#8b5cf6',
            isActive: true,
          },
        ],
      });
    }

    // Check if user has availability rules
    const availCount = await prisma.availabilityRule.count({ where: { userId: session.userId } });
    if (availCount === 0) {
      for (let day = 1; day <= 5; day++) {
        await prisma.availabilityRule.create({
          data: {
            userId: session.userId,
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
    }

    return successResponse({ message: 'Starter appointments and schedule provisioned successfully' });
  } catch (err) {
    return handleApiError(err);
  }
}
