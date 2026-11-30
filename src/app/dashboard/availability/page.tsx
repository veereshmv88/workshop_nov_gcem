'use client';

import React, { useState, useEffect } from 'react';
import {
  CalendarDays,
  Clock,
  Plus,
  Trash2,
  Save,
  Loader2,
  AlertCircle,
  CheckCircle,
  Coffee,
} from 'lucide-react';

const DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

interface BreakItem {
  startTime: string;
  endTime: string;
  name?: string;
}

interface DayRule {
  dayOfWeek: number;
  isActive: boolean;
  startTime: string;
  endTime: string;
  bufferBefore: number;
  bufferAfter: number;
  minNoticeHours: number;
  maxWindowDays: number;
  breaks: BreakItem[];
}

interface UnavailableDate {
  id: string;
  date: string;
  reason?: string;
}

export default function AvailabilityPage() {
  const [rules, setRules] = useState<DayRule[]>([]);
  const [unavailableDates, setUnavailableDates] = useState<UnavailableDate[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // New unavailable date form
  const [newDate, setNewDate] = useState('');
  const [newDateReason, setNewDateReason] = useState('');
  const [addingDate, setAddingDate] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [resSchedule, resDates] = await Promise.all([
        fetch('/api/availability'),
        fetch('/api/availability/unavailable-dates'),
      ]);

      const dataSchedule = await resSchedule.json();
      const dataDates = await resDates.json();

      if (dataSchedule.success) {
        const fetchedRules = dataSchedule.data.schedule || [];
        const fullRules: DayRule[] = [];

        for (let day = 0; day <= 6; day++) {
          const found = fetchedRules.find((r: any) => r.dayOfWeek === day);
          if (found) {
            fullRules.push({
              dayOfWeek: day,
              isActive: found.isActive,
              startTime: found.startTime,
              endTime: found.endTime,
              bufferBefore: found.bufferBefore || 0,
              bufferAfter: found.bufferAfter || 10,
              minNoticeHours: found.minNoticeHours || 2,
              maxWindowDays: found.maxWindowDays || 60,
              breaks: found.breaks || [],
            });
          } else {
            fullRules.push({
              dayOfWeek: day,
              isActive: day >= 1 && day <= 5,
              startTime: '09:00',
              endTime: '17:00',
              bufferBefore: 0,
              bufferAfter: 10,
              minNoticeHours: 2,
              maxWindowDays: 60,
              breaks: [],
            });
          }
        }
        setRules(fullRules);
      }

      if (dataDates.success) {
        setUnavailableDates(dataDates.data.dates || []);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleDay = (dayIndex: number) => {
    setRules((prev) =>
      prev.map((r) => (r.dayOfWeek === dayIndex ? { ...r, isActive: !r.isActive } : r))
    );
  };

  const handleTimeChange = (dayIndex: number, field: 'startTime' | 'endTime', value: string) => {
    setRules((prev) =>
      prev.map((r) => (r.dayOfWeek === dayIndex ? { ...r, [field]: value } : r))
    );
  };

  const handleAddBreak = (dayIndex: number) => {
    setRules((prev) =>
      prev.map((r) => {
        if (r.dayOfWeek !== dayIndex) return r;
        return {
          ...r,
          breaks: [...r.breaks, { startTime: '12:00', endTime: '13:00', name: 'Lunch Break' }],
        };
      })
    );
  };

  const handleRemoveBreak = (dayIndex: number, breakIdx: number) => {
    setRules((prev) =>
      prev.map((r) => {
        if (r.dayOfWeek !== dayIndex) return r;
        const newBreaks = [...r.breaks];
        newBreaks.splice(breakIdx, 1);
        return { ...r, breaks: newBreaks };
      })
    );
  };

  const handleBreakChange = (
    dayIndex: number,
    breakIdx: number,
    field: 'startTime' | 'endTime' | 'name',
    val: string
  ) => {
    setRules((prev) =>
      prev.map((r) => {
        if (r.dayOfWeek !== dayIndex) return r;
        const newBreaks = [...r.breaks];
        newBreaks[breakIdx] = { ...newBreaks[breakIdx], [field]: val };
        return { ...r, breaks: newBreaks };
      })
    );
  };

  const handleSaveSchedule = async () => {
    setSaving(true);
    setError(null);
    setSaveSuccess(false);

    try {
      const res = await fetch('/api/availability', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rules }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update schedule');
      }

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleAddUnavailableDate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDate) return;

    setAddingDate(true);
    try {
      const res = await fetch('/api/availability/unavailable-dates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: newDate, reason: newDateReason }),
      });

      const data = await res.json();
      if (res.ok) {
        setUnavailableDates((prev) => [...prev, data.data.date]);
        setNewDate('');
        setNewDateReason('');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setAddingDate(false);
    }
  };

  const handleRemoveUnavailableDate = async (id: string) => {
    try {
      const res = await fetch(`/api/availability/unavailable-dates?id=${id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setUnavailableDates((prev) => prev.filter((d) => d.id !== id));
      }
    } catch (e) {
      console.error(e);
    }
  };

  if (loading) {
    return (
      <div className="p-16 text-center">
        <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto" />
        <p className="text-xs text-slate-400 mt-2 font-medium">Loading availability rules...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Availability</h1>
          <p className="text-sm text-slate-500 mt-1">
            Configure your standard weekly working hours, lunch breaks, and holiday calendar overrides.
          </p>
        </div>

        <button
          onClick={handleSaveSchedule}
          disabled={saving}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 disabled:opacity-50 shadow-sm transition"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>{saving ? 'Saving...' : 'Save Schedule'}</span>
        </button>
      </div>

      {saveSuccess && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2.5 shadow-2xs">
          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Weekly schedule and Valkey availability caches have been successfully refreshed!</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2.5 shadow-2xs">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Global Booking Rules */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200/80 shadow-xs">
        <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4">
          Booking Notice & Buffer Controls
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Buffer After Meeting
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                max={60}
                value={rules[1]?.bufferAfter ?? 10}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setRules((prev) => prev.map((r) => ({ ...r, bufferAfter: val })));
                }}
                className="w-24 px-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
              <span className="text-xs font-medium text-slate-500">minutes</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">Prevents back-to-back booking fatigue.</p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Minimum Advance Notice
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                max={48}
                value={rules[1]?.minNoticeHours ?? 2}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setRules((prev) => prev.map((r) => ({ ...r, minNoticeHours: val })));
                }}
                className="w-24 px-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
              <span className="text-xs font-medium text-slate-500">hours</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">Lead time before guests can schedule.</p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Maximum Booking Horizon
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={180}
                value={rules[1]?.maxWindowDays ?? 60}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setRules((prev) => prev.map((r) => ({ ...r, maxWindowDays: val })));
                }}
                className="w-24 px-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
              <span className="text-xs font-medium text-slate-500">days</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">Furthest date in future guests can book.</p>
          </div>
        </div>
      </div>

      {/* Weekly Working Hours Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs divide-y divide-slate-100 overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Weekly Hours & Break Intervals
          </h2>
          <span className="text-xs font-mono text-slate-400">Timezone synchronized</span>
        </div>

        {rules.map((rule) => {
          const dayName = DAYS[rule.dayOfWeek];

          return (
            <div key={rule.dayOfWeek} className="p-5 sm:px-6 hover:bg-slate-50/60 transition">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                {/* Day toggle */}
                <div className="flex items-center gap-3 w-40">
                  <input
                    type="checkbox"
                    id={`day-${rule.dayOfWeek}`}
                    checked={rule.isActive}
                    onChange={() => handleToggleDay(rule.dayOfWeek)}
                    className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300"
                  />
                  <label
                    htmlFor={`day-${rule.dayOfWeek}`}
                    className={`text-sm font-bold cursor-pointer ${
                      rule.isActive ? 'text-slate-900' : 'text-slate-400'
                    }`}
                  >
                    {dayName}
                  </label>
                </div>

                {/* Hours or Unavailable */}
                {rule.isActive ? (
                  <div className="flex flex-wrap items-center gap-3 flex-1">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="time"
                        value={rule.startTime}
                        onChange={(e) => handleTimeChange(rule.dayOfWeek, 'startTime', e.target.value)}
                        className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg text-slate-800 bg-white"
                      />
                      <span className="text-xs text-slate-400 font-medium">to</span>
                      <input
                        type="time"
                        value={rule.endTime}
                        onChange={(e) => handleTimeChange(rule.dayOfWeek, 'endTime', e.target.value)}
                        className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg text-slate-800 bg-white"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAddBreak(rule.dayOfWeek)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-blue-600 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Break</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex-1">
                    <span className="text-xs text-slate-400 italic">Day Off / Unavailable</span>
                  </div>
                )}
              </div>

              {/* Breaks Sub-rows */}
              {rule.isActive && rule.breaks.length > 0 && (
                <div className="mt-3 ml-0 sm:ml-40 space-y-2 pt-2 border-t border-slate-100">
                  {rule.breaks.map((b, idx) => (
                    <div key={idx} className="flex items-center gap-2 bg-slate-50 px-3.5 py-1.5 rounded-xl border border-slate-200/70 max-w-md">
                      <Coffee className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <input
                        type="text"
                        value={b.name || 'Break'}
                        onChange={(e) => handleBreakChange(rule.dayOfWeek, idx, 'name', e.target.value)}
                        className="text-xs font-semibold text-slate-700 bg-transparent border-0 focus:outline-none w-28"
                      />
                      <input
                        type="time"
                        value={b.startTime}
                        onChange={(e) => handleBreakChange(rule.dayOfWeek, idx, 'startTime', e.target.value)}
                        className="px-2 py-0.5 text-xs border border-slate-300 rounded-md bg-white text-slate-800"
                      />
                      <span className="text-xs text-slate-400">-</span>
                      <input
                        type="time"
                        value={b.endTime}
                        onChange={(e) => handleBreakChange(rule.dayOfWeek, idx, 'endTime', e.target.value)}
                        className="px-2 py-0.5 text-xs border border-slate-300 rounded-md bg-white text-slate-800"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveBreak(rule.dayOfWeek, idx)}
                        className="p-1 text-slate-400 hover:text-rose-600 transition ml-auto"
                        title="Remove Break"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Blocked Dates & Holidays */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200/80 shadow-xs space-y-5">
        <div>
          <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Blocked Dates & Holidays
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Mark specific calendar dates as unavailable to block any incoming bookings.
          </p>
        </div>

        <form onSubmit={handleAddUnavailableDate} className="flex flex-col sm:flex-row items-center gap-3">
          <input
            type="date"
            required
            value={newDate}
            onChange={(e) => setNewDate(e.target.value)}
            className="w-full sm:w-auto px-3.5 py-2 text-xs border border-slate-300 rounded-xl bg-white"
          />
          <input
            type="text"
            placeholder="Reason (e.g. Conference Keynote / Vacation Day)"
            value={newDateReason}
            onChange={(e) => setNewDateReason(e.target.value)}
            className="w-full sm:flex-1 px-3.5 py-2 text-xs border border-slate-300 rounded-xl bg-white"
          />
          <button
            type="submit"
            disabled={addingDate}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-50 transition"
          >
            {addingDate ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>Block Date</span>
          </button>
        </form>

        {unavailableDates.length === 0 ? (
          <p className="text-xs text-slate-400 italic">No unavailable dates configured.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-2">
            {unavailableDates.map((d) => (
              <div
                key={d.id}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between"
              >
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    {new Date(d.date).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                      timeZone: 'UTC',
                    })}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">{d.reason || 'Blocked'}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveUnavailableDate(d.id)}
                  className="p-1 text-slate-400 hover:text-rose-600 transition"
                  title="Remove block"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
