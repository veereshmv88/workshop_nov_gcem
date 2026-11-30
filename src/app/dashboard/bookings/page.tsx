'use client';

import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Clock,
  Mail,
  Video,
  FileText,
  Loader2,
  AlertCircle,
  Filter,
} from 'lucide-react';

interface BookingHistory {
  id: string;
  action: string;
  newStatus: string;
  changedBy: string;
  reason?: string;
  createdAt: string;
}

interface BookingItem {
  id: string;
  guestName: string;
  guestEmail: string;
  guestNotes?: string;
  guestTimeZone: string;
  startTime: string;
  endTime: string;
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED';
  meetingLink?: string;
  cancellationReason?: string;
  appointmentType: {
    title: string;
    duration: number;
    color: string;
  };
  history?: BookingHistory[];
}

export default function BookingsManagementPage() {
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Cancellation modal
  const [cancellingBooking, setCancellingBooking] = useState<BookingItem | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelSubmitting, setCancelSubmitting] = useState(false);

  // Selected booking details drawer/modal
  const [selectedBooking, setSelectedBooking] = useState<BookingItem | null>(null);

  const fetchBookings = async () => {
    try {
      setLoading(true);
      const url = statusFilter === 'ALL' ? '/api/bookings' : `/api/bookings?status=${statusFilter}`;
      const res = await fetch(url);
      const data = await res.json();
      if (data.success) {
        setBookings(data.data.bookings || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, [statusFilter]);

  const handleUpdateStatus = async (id: string, status: string, reason?: string) => {
    setUpdatingId(id);
    try {
      const res = await fetch(`/api/bookings/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, reason }),
      });

      const data = await res.json();
      if (res.ok) {
        setBookings((prev) =>
          prev.map((b) => (b.id === id ? { ...b, status: status as any, cancellationReason: reason } : b))
        );
        if (selectedBooking && selectedBooking.id === id) {
          setSelectedBooking((prev: any) => ({ ...prev, status, cancellationReason: reason }));
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setUpdatingId(null);
      setCancellingBooking(null);
      setCancelReason('');
      setCancelSubmitting(false);
    }
  };

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancellingBooking) return;
    setCancelSubmitting(true);
    await handleUpdateStatus(cancellingBooking.id, 'CANCELLED', cancelReason);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Bookings Pipeline</h1>
          <p className="text-sm text-slate-500 mt-1">
            Track and manage scheduled appointments, review guest agendas, and manage cancellations.
          </p>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/60">
          {['ALL', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].map((tab) => (
            <button
              key={tab}
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition ${
                statusFilter === tab
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {tab.charAt(0) + tab.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Bookings Table / List */}
      {loading ? (
        <div className="p-16 text-center">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto" />
          <p className="text-xs text-slate-400 mt-2 font-medium">Loading appointments...</p>
        </div>
      ) : bookings.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-2xl border border-slate-200/80">
          <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-900">No bookings found</h3>
          <p className="text-xs text-slate-500 mt-1">
            {statusFilter === 'ALL'
              ? 'You do not have any appointments booked yet.'
              : `No appointments with status ${statusFilter}.`}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="divide-y divide-slate-100">
            {bookings.map((booking) => {
              const start = new Date(booking.startTime);
              const statusColor =
                booking.status === 'CONFIRMED'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : booking.status === 'CANCELLED'
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : booking.status === 'COMPLETED'
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : 'bg-slate-100 text-slate-700 border-slate-200';

              return (
                <div
                  key={booking.id}
                  className="p-5 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/60 transition"
                >
                  <div className="flex items-start gap-4">
                    <div
                      className="w-3 h-12 rounded-full shrink-0 mt-0.5"
                      style={{ backgroundColor: booking.appointmentType.color }}
                    />
                    <div>
                      <div className="flex items-center gap-2.5">
                        <h4 className="text-sm font-bold text-slate-900">{booking.guestName}</h4>
                        <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${statusColor}`}>
                          {booking.status}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 mt-1 flex items-center gap-2 font-medium">
                        <span>{booking.appointmentType.title}</span>
                        <span>•</span>
                        <span>
                          {start.toLocaleString('en-US', {
                            weekday: 'short',
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </span>
                      </p>

                      <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-slate-500">
                        <span className="flex items-center gap-1 font-medium">
                          <Mail className="w-3.5 h-3.5 text-slate-400" />
                          {booking.guestEmail}
                        </span>
                        {booking.meetingLink && (
                          <a
                            href={booking.meetingLink}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center gap-1 text-blue-600 font-semibold hover:underline"
                          >
                            <Video className="w-3.5 h-3.5" />
                            Meeting Link
                          </a>
                        )}
                        {booking.guestNotes && (
                          <span className="flex items-center gap-1 italic text-slate-400 truncate max-w-xs">
                            <FileText className="w-3.5 h-3.5" />
                            &ldquo;{booking.guestNotes}&rdquo;
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end md:self-center">
                    <button
                      onClick={() => setSelectedBooking(booking)}
                      className="px-3.5 py-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-xl transition"
                    >
                      View Details
                    </button>

                    {booking.status === 'CONFIRMED' && (
                      <>
                        <button
                          onClick={() => handleUpdateStatus(booking.id, 'COMPLETED')}
                          disabled={updatingId === booking.id}
                          className="px-3.5 py-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition"
                          title="Mark session as completed"
                        >
                          Complete
                        </button>
                        <button
                          onClick={() => setCancellingBooking(booking)}
                          disabled={updatingId === booking.id}
                          className="px-3.5 py-1.5 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Booking Details Modal */}
      {selectedBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 animate-in fade-in zoom-in duration-150 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">Booking Summary</h3>
              <button
                onClick={() => setSelectedBooking(null)}
                className="text-slate-400 hover:text-slate-700 text-sm font-bold p-1"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div>
                <span className="text-slate-400 uppercase font-bold text-[10px]">Session</span>
                <p className="text-sm font-bold text-slate-900">
                  {selectedBooking.appointmentType.title} ({selectedBooking.appointmentType.duration} mins)
                </p>
              </div>

              <div>
                <span className="text-slate-400 uppercase font-bold text-[10px]">Scheduled Time</span>
                <p className="font-semibold text-slate-800">
                  {new Date(selectedBooking.startTime).toLocaleString('en-US', {
                    dateStyle: 'full',
                    timeStyle: 'short',
                  })}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <span className="text-slate-400 uppercase font-bold text-[10px]">Guest Name</span>
                  <p className="font-semibold text-slate-800">{selectedBooking.guestName}</p>
                </div>
                <div>
                  <span className="text-slate-400 uppercase font-bold text-[10px]">Guest Email</span>
                  <p className="font-semibold text-slate-800">{selectedBooking.guestEmail}</p>
                </div>
              </div>

              {selectedBooking.guestNotes && (
                <div>
                  <span className="text-slate-400 uppercase font-bold text-[10px]">Guest Notes</span>
                  <p className="p-3 bg-slate-50 rounded-xl text-slate-700 mt-1 border border-slate-200/60 leading-relaxed">
                    {selectedBooking.guestNotes}
                  </p>
                </div>
              )}

              {selectedBooking.cancellationReason && (
                <div>
                  <span className="text-rose-600 uppercase font-bold text-[10px]">Cancellation Reason</span>
                  <p className="p-3 bg-rose-50 text-rose-800 rounded-xl mt-1 border border-rose-200">
                    {selectedBooking.cancellationReason}
                  </p>
                </div>
              )}

              {selectedBooking.meetingLink && (
                <div>
                  <span className="text-slate-400 uppercase font-bold text-[10px]">Meeting URL</span>
                  <p className="mt-1">
                    <a
                      href={selectedBooking.meetingLink}
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-600 font-bold hover:underline"
                    >
                      {selectedBooking.meetingLink}
                    </a>
                  </p>
                </div>
              )}

              {/* History / Audit trail */}
              {selectedBooking.history && selectedBooking.history.length > 0 && (
                <div className="pt-3 border-t border-slate-100">
                  <span className="text-slate-400 uppercase font-bold text-[10px]">
                    Booking History & Audit Trail
                  </span>
                  <div className="mt-2 space-y-2">
                    {selectedBooking.history.map((h) => (
                      <div key={h.id} className="text-[11px] text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-200/50">
                        <span className="font-bold text-slate-800">{h.action}</span> by {h.changedBy} on{' '}
                        {new Date(h.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        {h.reason && <p className="text-slate-500 italic mt-0.5">{h.reason}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setSelectedBooking(null)}
                className="px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 rounded-xl transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancellation Confirmation Modal */}
      {cancellingBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 animate-in fade-in zoom-in duration-150">
            <h3 className="text-base font-bold text-slate-900">Cancel Appointment</h3>
            <p className="text-xs text-slate-500 mt-1">
              Cancelling will trigger an Aiven Kafka cancellation event to notify{' '}
              <strong>{cancellingBooking.guestName}</strong> and free up this time slot.
            </p>

            <form onSubmit={handleConfirmCancel} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Reason for Cancellation
                </label>
                <textarea
                  required
                  rows={3}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="e.g. Schedule conflict, urgent architecture meeting..."
                  className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCancellingBooking(null)}
                  className="px-3.5 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition"
                >
                  Keep Booking
                </button>
                <button
                  type="submit"
                  disabled={cancelSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-rose-600 text-white text-xs font-bold rounded-xl hover:bg-rose-700 disabled:opacity-50 transition"
                >
                  {cancelSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Confirm Cancellation</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
