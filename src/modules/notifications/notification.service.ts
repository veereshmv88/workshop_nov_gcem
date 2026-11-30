import nodemailer, { Transporter } from 'nodemailer';
import { prisma } from '@/infrastructure/postgres/client';
import { env } from '@/config/env';
import { AppointmentCreatedEvent, AppointmentCancelledEvent } from '@/events/contracts';

export class NotificationService {
  private transporter: Transporter | null = null;

  constructor() {
    this.initTransporter();
  }

  private initTransporter() {
    if (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASSWORD) {
      try {
        this.transporter = nodemailer.createTransport({
          host: env.SMTP_HOST,
          port: Number(env.SMTP_PORT) || 587,
          secure: env.SMTP_PORT === '465',
          auth: {
            user: env.SMTP_USER,
            pass: env.SMTP_PASSWORD,
          },
        });
        console.log('✉️ [SMTP] Configured remote SMTP transporter with host:', env.SMTP_HOST);
      } catch (err: any) {
        console.warn('⚠️ [SMTP] Failed to initialize SMTP:', err.message);
        this.transporter = null;
      }
    } else {
      console.log('ℹ️ [SMTP] Remote SMTP credentials not configured. Using active development notification logger.');
    }
  }

  async sendEmail(to: string, subject: string, html: string, text: string): Promise<boolean> {
    if (this.transporter) {
      try {
        await this.transporter.sendMail({
          from: env.SMTP_FROM,
          to,
          subject,
          text,
          html,
        });
        return true;
      } catch (err: any) {
        console.error('❌ [SMTP] Error sending email via transporter:', err.message);
        // fall back to log
      }
    }

    // Structured Development Notification Logger
    console.log('\n=================== 📨 [DEVELOPMENT EMAIL DISPATCH] ===================');
    console.log(`To:      ${to}`);
    console.log(`From:    ${env.SMTP_FROM}`);
    console.log(`Subject: ${subject}`);
    console.log('----------------------------------------------------------------------');
    console.log(text);
    console.log('======================================================================\n');
    return true;
  }

  async handleAppointmentCreated(event: AppointmentCreatedEvent): Promise<void> {
    const { bookingId, guestEmail, guestName, appointmentTitle, startTime, endTime, meetingLink } =
      event.data;

    // Idempotency check: verify if confirmation already logged
    const existingLog = await prisma.notificationLog.findFirst({
      where: {
        bookingId,
        type: 'BOOKING_CONFIRMATION',
        recipient: guestEmail,
        status: 'SENT',
      },
    });

    if (existingLog) {
      console.log(`ℹ️ [Notification Worker] Confirmation already sent for booking ${bookingId}. Skipping.`);
      return;
    }

    const startFormatted = new Date(startTime).toLocaleString('en-US', {
      dateStyle: 'full',
      timeStyle: 'short',
    });
    const subject = `Confirmed: ${appointmentTitle || 'Meeting'} on ${startFormatted}`;

    const text = `Hi ${guestName || 'there'},\n\nYour appointment "${appointmentTitle || 'Session'}" has been confirmed!\n\nWhen: ${startFormatted}\nMeeting Details: ${meetingLink || 'Details will be provided by your host.'}\n\nThank you for booking with Schedula!`;

    const html = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; rounded: 8px;">
        <h2 style="color: #2563eb;">Appointment Confirmed!</h2>
        <p>Hi <strong>${guestName || 'Guest'}</strong>,</p>
        <p>Your appointment has been successfully scheduled:</p>
        <div style="background-color: #f3f4f6; padding: 15px; border-radius: 6px; margin: 15px 0;">
          <p><strong>Appointment:</strong> ${appointmentTitle || 'Consultation'}</p>
          <p><strong>Time:</strong> ${startFormatted}</p>
          ${meetingLink ? `<p><strong>Meeting Link:</strong> <a href="${meetingLink}">${meetingLink}</a></p>` : ''}
        </div>
        <p style="color: #6b7280; font-size: 13px;">Need to make changes? Reach out directly to your host.</p>
      </div>
    `;

    try {
      await this.sendEmail(guestEmail, subject, html, text);

      await prisma.notificationLog.create({
        data: {
          bookingId,
          recipient: guestEmail,
          type: 'BOOKING_CONFIRMATION',
          channel: 'EMAIL',
          status: 'SENT',
          subject,
          bodyPreview: text.slice(0, 200),
          sentAt: new Date(),
        },
      });
      console.log(`✅ [Notification Worker] Logged sent confirmation notification for booking ${bookingId}`);
    } catch (err: any) {
      await prisma.notificationLog.create({
        data: {
          bookingId,
          recipient: guestEmail,
          type: 'BOOKING_CONFIRMATION',
          channel: 'EMAIL',
          status: 'FAILED',
          subject,
          error: err.message,
        },
      });
      throw err;
    }
  }

  async handleAppointmentCancelled(event: AppointmentCancelledEvent): Promise<void> {
    const { bookingId, guestEmail, guestName, appointmentTitle, startTime, cancellationReason } =
      event.data;

    // Idempotency check
    const existingLog = await prisma.notificationLog.findFirst({
      where: {
        bookingId,
        type: 'BOOKING_CANCELLATION',
        recipient: guestEmail,
        status: 'SENT',
      },
    });

    if (existingLog) {
      console.log(`ℹ️ [Notification Worker] Cancellation already sent for booking ${bookingId}. Skipping.`);
      return;
    }

    const startFormatted = new Date(startTime).toLocaleString('en-US', {
      dateStyle: 'full',
      timeStyle: 'short',
    });
    const subject = `Cancelled: ${appointmentTitle || 'Meeting'} on ${startFormatted}`;

    const text = `Hi ${guestName || 'there'},\n\nYour appointment "${appointmentTitle || 'Session'}" scheduled for ${startFormatted} has been cancelled.\n\nReason: ${cancellationReason || 'Host schedule change'}\n\nPlease visit your host's Schedula booking link if you would like to reschedule.`;

    const html = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #fee2e2; rounded: 8px;">
        <h2 style="color: #dc2626;">Appointment Cancelled</h2>
        <p>Hi <strong>${guestName || 'Guest'}</strong>,</p>
        <p>Your appointment has been cancelled:</p>
        <div style="background-color: #fef2f2; padding: 15px; border-radius: 6px; margin: 15px 0;">
          <p><strong>Appointment:</strong> ${appointmentTitle || 'Consultation'}</p>
          <p><strong>Scheduled Time:</strong> ${startFormatted}</p>
          <p><strong>Reason:</strong> ${cancellationReason || 'Schedule change'}</p>
        </div>
      </div>
    `;

    try {
      await this.sendEmail(guestEmail, subject, html, text);

      await prisma.notificationLog.create({
        data: {
          bookingId,
          recipient: guestEmail,
          type: 'BOOKING_CANCELLATION',
          channel: 'EMAIL',
          status: 'SENT',
          subject,
          bodyPreview: text.slice(0, 200),
          sentAt: new Date(),
        },
      });
      console.log(`✅ [Notification Worker] Logged sent cancellation notification for booking ${bookingId}`);
    } catch (err: any) {
      await prisma.notificationLog.create({
        data: {
          bookingId,
          recipient: guestEmail,
          type: 'BOOKING_CANCELLATION',
          channel: 'EMAIL',
          status: 'FAILED',
          subject,
          error: err.message,
        },
      });
      throw err;
    }
  }
}

export const notificationService = new NotificationService();
