import React from 'react';
import Link from 'next/link';
import { getCurrentSession } from '@/modules/auth/session';
import { bookingService } from '@/modules/bookings/booking.service';
import { prisma } from '@/infrastructure/postgres/client';
import {
  Calendar,
  CheckCircle2,
  Clock,
  XCircle,
  Plus,
  ExternalLink,
  ChevronRight,
  ArrowUpRight,
  Copy,
  Zap,
  Sparkles,
  Radio,
  Database,
  Layers,
} from 'lucide-react';
import { DashboardClientActions } from './client-actions';

export default async function DashboardOverviewPage() {
  const session = await getCurrentSession();
  if (!session) return null;

  const [metrics, recentBookings, activeAptCount, totalAptCount] = await Promise.all([
    bookingService.getBookingMetrics(session.userId),
    prisma.booking.findMany({
      where: { hostId: session.userId },
      include: { appointmentType: true },
      orderBy: { createdAt: 'desc' },
      take: 6,
    }),
    prisma.appointmentType.count({
      where: { userId: session.userId, isActive: true },
    }),
    prisma.appointmentType.count({
      where: { userId: session.userId },
    }),
  ]);

  const metricCards = [
    {
      label: 'Upcoming Sessions',
      value: metrics.upcoming,
      icon: Clock,
      color: 'text-blue-600 bg-blue-50 border-blue-200/70',
      badge: 'Real-time',
    },
    {
      label: 'Total Bookings',
      value: metrics.total,
      icon: Calendar,
      color: 'text-indigo-600 bg-indigo-50 border-indigo-200/70',
      badge: 'Lifetime',
    },
    {
      label: 'Completed',
      value: metrics.completed,
      icon: CheckCircle2,
      color: 'text-emerald-600 bg-emerald-50 border-emerald-200/70',
      badge: 'Finished',
    },
    {
      label: 'Cancelled',
      value: metrics.cancelled,
      icon: XCircle,
      color: 'text-rose-600 bg-rose-50 border-rose-200/70',
      badge: 'Archived',
    },
  ];

  const hasNoData = totalAptCount === 0 && metrics.total === 0;

  return (
    <div className="space-y-8">
      {/* Top Banner / Welcome Header */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/60 text-[11px] font-bold uppercase tracking-wider">
              Host Workspace
            </span>
            <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/60 text-[11px] font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Aiven Cloud Active
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Welcome back, {session.fullName}
          </h1>
          <p className="text-sm text-slate-500 mt-1 font-normal">
            Your personalized scheduling links and real-time appointment pipeline are ready.
          </p>
        </div>

        <DashboardClientActions username={session.username} hasNoData={hasNoData} />
      </div>

      {/* Cloud Infrastructure Telemetry Bar */}
      <div className="bg-slate-900 text-slate-200 p-4 rounded-xl border border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-4 text-xs font-mono">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-amber-400" />
          <span className="font-semibold text-white">Live Infrastructure:</span>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-[11px]">
          <span className="flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-blue-400" />
            <span>Aiven PostgreSQL</span>
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
          </span>

          <span className="flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 text-purple-400" />
            <span>Aiven Valkey (TLS Cache & Lock)</span>
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
          </span>

          <span className="flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-rose-400" />
            <span>Aiven Kafka (Outbox Stream)</span>
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
          </span>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {metricCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:border-slate-300 transition"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  {card.label}
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                  {card.badge}
                </span>
              </div>

              <div className="flex items-baseline justify-between mt-3">
                <p className="text-3xl font-extrabold text-slate-900 tracking-tight">{card.value}</p>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center border ${card.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Feature Action Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Link
          href="/dashboard/appointments"
          className="p-6 rounded-2xl bg-white border border-slate-200/80 hover:border-blue-400 hover:shadow-sm transition group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-2.5 py-1 rounded-md">
              Appointment Types
            </span>
            <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition" />
          </div>
          <p className="text-lg font-bold text-slate-900 mt-3">
            {activeAptCount} Active Services
          </p>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            Configure meeting durations (15m, 30m, 60m), descriptions, and video conference links.
          </p>
        </Link>

        <Link
          href="/dashboard/availability"
          className="p-6 rounded-2xl bg-white border border-slate-200/80 hover:border-emerald-400 hover:shadow-sm transition group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-md">
              Weekly Schedule
            </span>
            <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition" />
          </div>
          <p className="text-lg font-bold text-slate-900 mt-3">Working Hours & Breaks</p>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            Fine-tune buffer periods, advance booking notices, lunch breaks, and holiday date overrides.
          </p>
        </Link>

        <Link
          href="/dashboard/bookings"
          className="p-6 rounded-2xl bg-white border border-slate-200/80 hover:border-purple-400 hover:shadow-sm transition group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-purple-600 bg-purple-50 px-2.5 py-1 rounded-md">
              Calendar Pipeline
            </span>
            <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-purple-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition" />
          </div>
          <p className="text-lg font-bold text-slate-900 mt-3">Bookings Management</p>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            Review guest agendas, complete appointments, or trigger Kafka-driven cancellations.
          </p>
        </Link>
      </div>

      {/* Recent Booking Activity Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Recent Booking Activity</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Live updates synchronized across PostgreSQL and Kafka
            </p>
          </div>
          <Link
            href="/dashboard/bookings"
            className="text-xs font-bold text-blue-600 hover:underline flex items-center gap-1"
          >
            <span>View all</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recentBookings.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <Calendar className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">No bookings recorded yet</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              Share your public link <code className="bg-slate-100 px-1.5 py-0.5 rounded text-blue-600 font-mono">/book/{session.username}</code> with guests to begin receiving appointments.
            </p>
            <div className="mt-4">
              <a
                href={`/book/${session.username}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition shadow-xs"
              >
                <span>Open Your Public Booking Page</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentBookings.map((b) => {
              const statusColor =
                b.status === 'CONFIRMED'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : b.status === 'CANCELLED'
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : 'bg-slate-100 text-slate-700 border-slate-200';

              return (
                <div key={b.id} className="p-5 flex items-center justify-between hover:bg-slate-50/60 transition">
                  <div className="flex items-center gap-3.5">
                    <div
                      className="w-3 h-10 rounded-full shrink-0"
                      style={{ backgroundColor: b.appointmentType?.color || '#2563eb' }}
                    />
                    <div>
                      <p className="text-sm font-bold text-slate-900">{b.guestName}</p>
                      <p className="text-xs text-slate-500">
                        {b.appointmentType?.title} • {new Date(b.startTime).toLocaleString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${statusColor}`}>
                      {b.status}
                    </span>
                    <Link
                      href={`/dashboard/bookings?id=${b.id}`}
                      className="text-xs text-slate-400 hover:text-slate-800 p-1"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
