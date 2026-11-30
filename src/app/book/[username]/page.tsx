'use client';

import React, { useState, useEffect, use, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Calendar as CalendarIcon,
  Clock,
  Video,
  MapPin,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Globe,
  User,
  Mail,
  FileText,
  Calendar,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

interface HostProfile {
  id: string;
  fullName: string;
  username: string;
  bio?: string;
  profileImage?: string;
  timeZone: string;
}

interface AppointmentType {
  id: string;
  title: string;
  slug: string;
  description?: string;
  duration: number;
  locationType: string;
  locationValue?: string;
  color: string;
}

interface Slot {
  startTime: string;
  endTime: string;
  formattedTime: string;
  available: boolean;
}

function BookingPageContent({ username }: { username: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Core state
  const [host, setHost] = useState<HostProfile | null>(null);
  const [appointmentTypes, setAppointmentTypes] = useState<AppointmentType[]>([]);
  const [selectedApt, setSelectedApt] = useState<AppointmentType | null>(null);

  // Calendar & Slot selection state
  const [selectedDate, setSelectedDate] = useState<Date>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1); // default to tomorrow
    return d;
  });
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);

  // Guest booking details state
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestNotes, setGuestNotes] = useState('');
  const [guestTimeZone, setGuestTimeZone] = useState(
    Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  );

  // Workflow submission state
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);

  // Fetch host & appointment types
  useEffect(() => {
    async function loadHostData() {
      try {
        setInitialLoading(true);
        const res = await fetch(`/api/users/${username}`);
        const data = await res.json();

        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Host not found');
        }

        setHost(data.data.host);
        const apts: AppointmentType[] = data.data.appointmentTypes || [];
        setAppointmentTypes(apts);

        // Pre-select appointment type if query param matches
        const aptSlug = searchParams.get('apt');
        if (aptSlug) {
          const match = apts.find((a) => a.slug === aptSlug);
          if (match) setSelectedApt(match);
          else if (apts.length > 0) setSelectedApt(apts[0]);
        } else if (apts.length > 0) {
          setSelectedApt(apts[0]);
        }
      } catch (err: any) {
        setErrorMessage(err.message);
      } finally {
        setInitialLoading(false);
      }
    }

    loadHostData();
  }, [username, searchParams]);

  // Fetch available slots when host, appointment type, or date changes
  useEffect(() => {
    if (!host || !selectedApt || !selectedDate) return;

    const hostId = host.id;
    const aptId = selectedApt.id;

    async function loadSlots(targetHostId: string, targetAptId: string) {
      try {
        setLoadingSlots(true);
        setSelectedSlot(null);
        setErrorMessage(null);

        const year = selectedDate.getFullYear();
        const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
        const day = String(selectedDate.getDate()).padStart(2, '0');
        const dateStr = `${year}-${month}-${day}`;

        const res = await fetch(
          `/api/availability/slots?hostId=${targetHostId}&appointmentTypeId=${targetAptId}&date=${dateStr}`
        );
        const data = await res.json();

        if (data.success) {
          setSlots(data.data.slots || []);
        } else {
          setSlots([]);
        }
      } catch (e) {
        console.error(e);
        setSlots([]);
      } finally {
        setLoadingSlots(false);
      }
    }

    loadSlots(hostId, aptId);
  }, [host, selectedApt, selectedDate]);

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!host || !selectedApt || !selectedSlot) return;

    setSubmitting(true);
    setErrorMessage(null);

    const idempotencyKey = `idemp_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'idempotency-key': idempotencyKey,
        },
        body: JSON.stringify({
          hostId: host.id,
          appointmentTypeId: selectedApt.id,
          startTime: selectedSlot.startTime,
          guestName,
          guestEmail,
          guestNotes,
          guestTimeZone,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Booking failed. Please select another time slot.');
      }

      router.push(`/book/${username}/confirmation?bookingId=${data.data.booking.id}`);
    } catch (err: any) {
      setErrorMessage(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDateChange = (daysToAdd: number) => {
    const next = new Date(selectedDate);
    next.setDate(next.getDate() + daysToAdd);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (next >= today) {
      setSelectedDate(next);
    }
  };

  if (initialLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto" />
          <p className="text-xs text-slate-500 mt-3 font-medium">Connecting to schedule...</p>
        </div>
      </div>
    );
  }

  if (!host) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white p-8 rounded-2xl max-w-md w-full text-center border border-slate-200 shadow-sm">
          <AlertCircle className="w-10 h-10 text-rose-500 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-slate-900">Host Not Found</h2>
          <p className="text-xs text-slate-500 mt-1">
            The booking link for &ldquo;{username}&rdquo; does not exist or has been disabled.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8 flex flex-col justify-center">
      <div className="max-w-5xl mx-auto w-full bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left Column: Host Details & Appointment Type Selector */}
          <div className="lg:col-span-5 p-6 sm:p-8 border-b lg:border-b-0 lg:border-r border-slate-200/80 bg-slate-50/50">
            {/* Host Profile Header */}
            <div className="flex items-center gap-4 mb-6">
              <div className="w-14 h-14 rounded-2xl bg-blue-600 text-white overflow-hidden shrink-0 border border-slate-200 shadow-xs flex items-center justify-center text-xl font-bold">
                {host.profileImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={host.profileImage}
                    alt={host.fullName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  host.fullName.charAt(0)
                )}
              </div>
              <div>
                <h1 className="text-lg font-extrabold text-slate-900 tracking-tight">{host.fullName}</h1>
                <p className="text-xs font-mono text-slate-500">@{host.username}</p>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-1">
                  <Globe className="w-3.5 h-3.5 text-slate-400" />
                  <span>{host.timeZone}</span>
                </div>
              </div>
            </div>

            {host.bio && (
              <p className="text-xs text-slate-600 mb-6 bg-white p-3.5 rounded-xl border border-slate-200/80 leading-relaxed shadow-2xs">
                {host.bio}
              </p>
            )}

            {/* Select Appointment Type */}
            <div className="space-y-3">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Select Service
              </label>

              {appointmentTypes.length === 0 ? (
                <div className="p-4 bg-white rounded-xl border border-slate-200 text-center">
                  <p className="text-xs text-slate-500">This host has not configured any public services yet.</p>
                </div>
              ) : (
                appointmentTypes.map((apt) => {
                  const isSelected = selectedApt?.id === apt.id;
                  return (
                    <button
                      key={apt.id}
                      type="button"
                      onClick={() => setSelectedApt(apt)}
                      className={`w-full text-left p-4 rounded-2xl border transition flex items-start justify-between ${
                        isSelected
                          ? 'bg-blue-50/80 border-blue-500 shadow-2xs'
                          : 'bg-white border-slate-200/90 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className="w-3 h-3 rounded-full mt-1 shrink-0"
                          style={{ backgroundColor: apt.color }}
                        />
                        <div>
                          <p className="text-xs font-bold text-slate-900">{apt.title}</p>
                          {apt.description && (
                            <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                              {apt.description}
                            </p>
                          )}
                          <div className="flex items-center gap-3 mt-2 text-[11px] text-slate-500">
                            <span className="flex items-center gap-1 font-semibold text-slate-700">
                              <Clock className="w-3 h-3 text-slate-400" />
                              {apt.duration} mins
                            </span>
                            {apt.locationType === 'LINK' ? (
                              <span className="flex items-center gap-1 text-blue-600">
                                <Video className="w-3 h-3" />
                                Video Call
                              </span>
                            ) : (
                              <span className="flex items-center gap-1 text-amber-600">
                                <MapPin className="w-3 h-3" />
                                In Person
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {isSelected && (
                        <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Calendar, Time Slots & Guest Form */}
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between">
            {errorMessage && (
              <div className="mb-5 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {!selectedSlot ? (
              <div>
                {/* Date Controls */}
                <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-6">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Select Date & Time</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Times formatted in your timezone ({guestTimeZone})
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDateChange(-1)}
                      className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 transition"
                      title="Previous day"
                    >
                      <ChevronLeft className="w-4 h-4 text-slate-600" />
                    </button>
                    <span className="text-xs font-bold text-slate-800 min-w-[130px] text-center bg-slate-50 py-1.5 px-3 rounded-lg border border-slate-200">
                      {selectedDate.toLocaleDateString('en-US', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDateChange(1)}
                      className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 transition"
                      title="Next day"
                    >
                      <ChevronRight className="w-4 h-4 text-slate-600" />
                    </button>
                  </div>
                </div>

                {/* Slots Grid */}
                {loadingSlots ? (
                  <div className="py-20 text-center">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto" />
                    <p className="text-xs text-slate-400 mt-2 font-medium">Checking live Valkey availability...</p>
                  </div>
                ) : slots.length === 0 ? (
                  <div className="py-20 text-center">
                    <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2">
                      <Clock className="w-5 h-5" />
                    </div>
                    <p className="text-sm font-bold text-slate-800">No time slots available</p>
                    <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
                      All slots are either booked or outside host working hours on this date.
                    </p>
                  </div>
                ) : (
                  <div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
                      {slots.map((slot) => (
                        <button
                          key={slot.startTime}
                          type="button"
                          onClick={() => setSelectedSlot(slot)}
                          className="px-3.5 py-3 text-xs font-bold rounded-xl border border-slate-200 text-slate-800 hover:border-blue-600 hover:bg-blue-50/60 hover:text-blue-700 transition shadow-2xs"
                        >
                          {slot.formattedTime}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Selected Slot Confirmation Form */
              <form onSubmit={handleBookingSubmit} className="space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
                      Selected Time Slot
                    </span>
                    <h3 className="text-base font-bold text-slate-900">
                      {new Date(selectedSlot.startTime).toLocaleString('en-US', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedSlot(null)}
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    Change slot
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Your Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="e.g. Jordan Miller"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Your Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    placeholder="jordan@example.com"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Confirmation email and calendar invite will be sent here.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Meeting Agenda or Notes (optional)
                  </label>
                  <textarea
                    rows={3}
                    value={guestNotes}
                    onChange={(e) => setGuestNotes(e.target.value)}
                    placeholder="Topics or questions you want to discuss..."
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400">
                    Protected by Aiven Valkey locks & PostgreSQL transactions.
                  </span>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 disabled:opacity-50 shadow-sm transition"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Reserving Slot...</span>
                      </>
                    ) : (
                      <>
                        <span>Confirm Booking</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PublicBookingPage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = use(params);

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto" />
        </div>
      }
    >
      <BookingPageContent username={username} />
    </Suspense>
  );
}
