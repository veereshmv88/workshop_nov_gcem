'use client';

import React, { useState, useEffect } from 'react';
import {
  Clock,
  Plus,
  Video,
  MapPin,
  Phone,
  Trash2,
  Edit2,
  Check,
  Copy,
  Loader2,
  AlertCircle,
  ToggleLeft,
  ToggleRight,
  ExternalLink,
} from 'lucide-react';

interface AppointmentType {
  id: string;
  title: string;
  slug: string;
  description?: string;
  duration: number;
  locationType: string;
  locationValue?: string;
  color: string;
  isActive: boolean;
}

export default function AppointmentsPage() {
  const [appointments, setAppointments] = useState<AppointmentType[]>([]);
  const [loading, setLoading] = useState(true);
  const [username, setUsername] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Form Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formDuration, setFormDuration] = useState(30);
  const [formLocationType, setFormLocationType] = useState('LINK');
  const [formLocationValue, setFormLocationValue] = useState('');
  const [formColor, setFormColor] = useState('#2563eb');
  const [formIsActive, setFormIsActive] = useState(true);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fetchAppointments = async () => {
    try {
      setLoading(true);
      const [resApt, resMe] = await Promise.all([
        fetch('/api/appointments'),
        fetch('/api/auth/me'),
      ]);

      const dataApt = await resApt.json();
      const dataMe = await resMe.json();

      if (dataApt.success) {
        setAppointments(dataApt.data.appointments);
      }
      if (dataMe.success && dataMe.data?.user?.username) {
        setUsername(dataMe.data.user.username);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAppointments();
  }, []);

  const openCreateModal = () => {
    setEditingId(null);
    setFormTitle('');
    setFormDescription('');
    setFormDuration(30);
    setFormLocationType('LINK');
    setFormLocationValue('');
    setFormColor('#2563eb');
    setFormIsActive(true);
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (apt: AppointmentType) => {
    setEditingId(apt.id);
    setFormTitle(apt.title);
    setFormDescription(apt.description || '');
    setFormDuration(apt.duration);
    setFormLocationType(apt.locationType || 'LINK');
    setFormLocationValue(apt.locationValue || '');
    setFormColor(apt.color || '#2563eb');
    setFormIsActive(apt.isActive);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormSubmitting(true);
    setFormError(null);

    const payload = {
      title: formTitle,
      description: formDescription,
      duration: Number(formDuration),
      locationType: formLocationType,
      locationValue: formLocationValue,
      color: formColor,
      isActive: formIsActive,
    };

    try {
      let res;
      if (editingId) {
        res = await fetch(`/api/appointments/${editingId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      } else {
        res = await fetch('/api/appointments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save appointment type');
      }

      setIsModalOpen(false);
      fetchAppointments();
    } catch (err: any) {
      setFormError(err.message);
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this appointment type?')) return;

    try {
      const res = await fetch(`/api/appointments/${id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchAppointments();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const toggleActiveStatus = async (apt: AppointmentType) => {
    try {
      const res = await fetch(`/api/appointments/${apt.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !apt.isActive }),
      });
      if (res.ok) {
        setAppointments((prev) =>
          prev.map((item) => (item.id === apt.id ? { ...item, isActive: !item.isActive } : item))
        );
      }
    } catch (e) {
      console.error(e);
    }
  };

  const copyBookingLink = (slug: string, id: string) => {
    const url = `${window.location.origin}/book/${username}?apt=${slug}`;
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Appointment Types</h1>
          <p className="text-sm text-slate-500 mt-1">
            Create, configure and manage meeting formats your guests can book on your schedule.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 shadow-sm transition self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New Appointment Type</span>
        </button>
      </div>

      {/* List / Cards */}
      {loading ? (
        <div className="p-16 text-center">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto" />
          <p className="text-xs text-slate-400 mt-2">Loading appointment types...</p>
        </div>
      ) : appointments.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-2xl border border-slate-200/80">
          <Clock className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-900">No appointment types yet</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-4">
            Create your first appointment type (such as 30-minute Consultation) to start receiving bookings.
          </p>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 transition"
          >
            <Plus className="w-4 h-4" />
            <span>Create Appointment Type</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {appointments.map((apt) => (
            <div
              key={apt.id}
              className={`bg-white rounded-2xl border transition flex flex-col justify-between shadow-xs ${
                apt.isActive ? 'border-slate-200/90 hover:border-slate-300' : 'border-slate-200 opacity-60'
              }`}
            >
              <div className="p-6">
                <div className="flex items-center justify-between mb-3.5">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: apt.color }}
                    />
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      {apt.duration} mins
                    </span>
                  </div>

                  <button
                    onClick={() => toggleActiveStatus(apt)}
                    title={apt.isActive ? 'Deactivate' : 'Activate'}
                    className="text-slate-400 hover:text-slate-700 transition"
                  >
                    {apt.isActive ? (
                      <ToggleRight className="w-7 h-7 text-blue-600" />
                    ) : (
                      <ToggleLeft className="w-7 h-7 text-slate-300" />
                    )}
                  </button>
                </div>

                <h3 className="text-base font-bold text-slate-900">{apt.title}</h3>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                  {apt.description || 'No description provided.'}
                </p>

                <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-500">
                  {apt.locationType === 'LINK' ? (
                    <>
                      <Video className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                      <span className="truncate">{apt.locationValue || 'Google Meet / Video Link'}</span>
                    </>
                  ) : apt.locationType === 'PHONE' ? (
                    <>
                      <Phone className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span>Phone Call</span>
                    </>
                  ) : (
                    <>
                      <MapPin className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <span className="truncate">{apt.locationValue || 'In-Person Address'}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="p-3.5 bg-slate-50/80 border-t border-slate-100 rounded-b-2xl flex items-center justify-between">
                <button
                  onClick={() => copyBookingLink(apt.slug, apt.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-blue-600 px-2 py-1 rounded-lg transition"
                >
                  {copiedId === apt.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-600">Copied Link</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-slate-400" />
                      <span>Copy Link</span>
                    </>
                  )}
                </button>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => openEditModal(apt)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-200/60 transition"
                    title="Edit"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(apt.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Form */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 animate-in fade-in zoom-in duration-150">
            <h2 className="text-lg font-bold text-slate-900 mb-1">
              {editingId ? 'Edit Appointment Type' : 'Create New Appointment Type'}
            </h2>
            <p className="text-xs text-slate-500 mb-5">
              Specify duration, location, color tag, and details for your guests.
            </p>

            {formError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Appointment Title
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. Technical Mentoring Session"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Description (optional)
                </label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="What will be covered in this meeting?"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Duration (Minutes)
                  </label>
                  <select
                    value={formDuration}
                    onChange={(e) => setFormDuration(Number(e.target.value))}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  >
                    <option value={15}>15 minutes</option>
                    <option value={30}>30 minutes</option>
                    <option value={45}>45 minutes</option>
                    <option value={60}>60 minutes</option>
                    <option value={90}>90 minutes</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Color Tag
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={formColor}
                      onChange={(e) => setFormColor(e.target.value)}
                      className="w-9 h-9 p-0.5 rounded-lg border border-slate-300 cursor-pointer"
                    />
                    <span className="text-xs font-mono text-slate-600">{formColor}</span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Location Type
                </label>
                <select
                  value={formLocationType}
                  onChange={(e) => setFormLocationType(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                >
                  <option value="LINK">Online Video Link (Google Meet / Zoom)</option>
                  <option value="PHONE">Phone Call</option>
                  <option value="IN_PERSON">In-Person Address</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Location or Meeting URL
                </label>
                <input
                  type="text"
                  value={formLocationValue}
                  onChange={(e) => setFormLocationValue(e.target.value)}
                  placeholder="https://meet.google.com/xyz-abc or Office Room 402"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 disabled:opacity-50 transition"
                >
                  {formSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingId ? 'Save Changes' : 'Create Type'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
