'use client';

import React, { useState, useEffect, use, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  CheckCircle2,
  Calendar,
  Clock,
  Video,
  User,
  Loader2,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

interface BookingDetails {
  id: string;
  guestName: string;
  guestEmail: string;
  guestNotes?: string;
  startTime: string;
  endTime: string;
  status: string;
  meetingLink?: string;
  appointmentType: {
    title: string;
    duration: number;
    color: string;
  };
}

function ConfirmationContent({ username }: { username: string }) {
  const searchParams = useSearchParams();
  const bookingId = searchParams.get('bookingId');

  const [booking, setBooking] = useState<BookingDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!bookingId) {
      setLoading(false);
      setError('Missing booking reference.');
      return;
    }

    async function loadBooking() {
      try {
        const res = await fetch(`/api/bookings/${bookingId}`);
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Booking details not found');
        }
        setBooking(data.data.booking);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    loadBooking();
  }, [bookingId]);

  if (loading) {
    return (
      <div className="py-20 text-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto" />
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="bg-white p-8 rounded-2xl max-w-md w-full text-center border border-neutral-200 mx-auto">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-neutral-900">Appointment Not Found</h2>
        <p className="text-xs text-neutral-500 mt-1">{error || 'Could not load appointment details.'}</p>
        <Link
          href={`/book/${username}`}
          className="mt-4 inline-block text-xs font-semibold text-blue-600 hover:underline"
        >
          Return to scheduling page
        </Link>
      </div>
    );
  }

  const startDate = new Date(booking.startTime);

  return (
    <div className="max-w-xl mx-auto bg-white rounded-2xl border border-neutral-200 shadow-sm p-8 text-center">
      {/* Animated Checkmark */}
      <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 mx-auto mb-4">
        <CheckCircle2 className="w-8 h-8" />
      </div>

      <h1 className="text-xl font-bold text-neutral-900">You are scheduled!</h1>
      <p className="text-xs text-neutral-500 mt-1">
        A confirmation email and calendar invitation have been dispatched to{' '}
        <strong>{booking.guestEmail}</strong>.
      </p>

      {/* Meeting Details Card */}
      <div className="mt-6 p-5 bg-neutral-50/80 rounded-xl border border-neutral-200/80 text-left space-y-3.5">
        <div className="flex items-center gap-2.5 pb-3 border-b border-neutral-200/60">
          <span
            className="w-3 h-3 rounded-full shrink-0"
            style={{ backgroundColor: booking.appointmentType.color }}
          />
          <h2 className="text-sm font-bold text-neutral-900">
            {booking.appointmentType.title} ({booking.appointmentType.duration} mins)
          </h2>
        </div>

        <div className="flex items-center gap-3 text-xs text-neutral-700">
          <Calendar className="w-4 h-4 text-neutral-400 shrink-0" />
          <span>
            {startDate.toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs text-neutral-700">
          <Clock className="w-4 h-4 text-neutral-400 shrink-0" />
          <span>
            {startDate.toLocaleTimeString('en-US', {
              hour: 'numeric',
              minute: '2-digit',
            })}{' '}
            -{' '}
            {new Date(booking.endTime).toLocaleTimeString('en-US', {
              hour: 'numeric',
              minute: '2-digit',
            })}
          </span>
        </div>

        {booking.meetingLink && (
          <div className="flex items-center gap-3 text-xs text-neutral-700">
            <Video className="w-4 h-4 text-blue-500 shrink-0" />
            <a
              href={booking.meetingLink}
              target="_blank"
              rel="noreferrer"
              className="text-blue-600 font-semibold hover:underline truncate"
            >
              {booking.meetingLink}
            </a>
          </div>
        )}

        <div className="flex items-center gap-3 text-xs text-neutral-700 pt-2 border-t border-neutral-200/60">
          <User className="w-4 h-4 text-neutral-400 shrink-0" />
          <span>
            Guest: <strong>{booking.guestName}</strong> ({booking.guestEmail})
          </span>
        </div>
      </div>

      <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
        <Link
          href={`/book/${username}`}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-neutral-300 bg-white text-xs font-semibold text-neutral-700 hover:bg-neutral-50 transition"
        >
          <span>Schedule another meeting</span>
        </Link>

        <Link
          href="/login"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition"
        >
          <span>Host Sign in</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}

export default function BookingConfirmationPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = use(params);

  return (
    <div className="min-h-screen bg-neutral-50/70 py-12 px-4 sm:px-6 lg:px-8">
      <Suspense fallback={<div className="py-20 text-center"><Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto" /></div>}>
        <ConfirmationContent username={username} />
      </Suspense>
    </div>
  );
}
