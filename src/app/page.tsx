import React from 'react';
import Link from 'next/link';
import {
  Calendar,
  Clock,
  Zap,
  ArrowRight,
  CheckCircle2,
  Radio,
  Database,
  Layers,
  ChevronRight,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white text-slate-900 selection:bg-blue-100 selection:text-blue-900">
      {/* Navigation */}
      <header className="border-b border-slate-100 sticky top-0 bg-white/90 backdrop-blur-md z-40">
        <div className="max-w-6xl mx-auto px-6 h-18 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-sm shadow-blue-500/20 group-hover:bg-blue-700 transition">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <span className="font-extrabold text-xl tracking-tight text-slate-900 block leading-none">
                Schedula
              </span>
              <span className="text-[10px] font-mono text-slate-400 block mt-0.5">
                Powered by Aiven
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-3">
            <Link
              href="/login"
              className="px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:text-slate-900 rounded-xl transition"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 shadow-sm transition"
            >
              <span>Get Started</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20 px-6 sm:py-28 max-w-5xl mx-auto text-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-blue-50 border border-blue-200/70 text-blue-700 text-xs font-bold mb-6 shadow-2xs">
          <Radio className="w-3.5 h-3.5 text-blue-600 animate-pulse" />
          <span>Integrated with Aiven PostgreSQL, Valkey & Kafka</span>
        </div>

        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-slate-900 max-w-4xl mx-auto leading-[1.15]">
          Appointment booking engineered for <span className="text-blue-600 underline decoration-blue-200 underline-offset-8">absolute reliability</span>.
        </h1>

        <p className="mt-6 text-base sm:text-lg text-slate-600 max-w-2xl mx-auto font-normal leading-relaxed">
          Schedula delivers fast, frictionless booking links for consultants, professors, and advisors.
          Built on a modular monolith with atomic Valkey locks and transactional outbox event streaming.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/register"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-blue-600 text-white font-bold text-sm hover:bg-blue-700 shadow-sm transition"
          >
            <span>Create Your Booking Link</span>
            <ArrowRight className="w-4 h-4" />
          </Link>

          <Link
            href="/login"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-slate-100 text-slate-800 font-bold text-sm hover:bg-slate-200/80 transition"
          >
            <span>Host Dashboard Login</span>
          </Link>
        </div>

        {/* Feature Badges */}
        <div className="mt-12 flex flex-wrap items-center justify-center gap-8 text-xs text-slate-600 font-medium">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Zero Double Bookings</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Transactional Outbox (PostgreSQL)</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Aiven Valkey Cache & Atomic Locks</span>
          </div>
        </div>
      </section>

      {/* Cloud Architecture Pillars */}
      <section className="py-20 bg-slate-50 border-y border-slate-200/80">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <h2 className="text-xs font-bold uppercase tracking-wider text-blue-600">
              Modular Monolith Architecture
            </h2>
            <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1.5 tracking-tight">
              Three Cloud Engines, One Cohesive Product
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 mt-2 leading-relaxed">
              Designed with domain-isolated services, typed interfaces, and independently executable worker daemons.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Aiven PostgreSQL */}
            <div className="p-8 bg-white rounded-3xl border border-slate-200 shadow-2xs hover:border-slate-300 transition">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 mb-5">
                <Database className="w-6 h-6" />
              </div>
              <h4 className="text-base font-bold text-slate-900">Aiven PostgreSQL</h4>
              <p className="text-xs text-slate-500 mt-2.5 leading-relaxed">
                Primary permanent source of truth with 10 normalized tables. Atomically commits customer bookings,
                status audit histories, and transactional outbox records under strict isolation.
              </p>
              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] font-mono text-slate-500">
                <span>Cluster: pg-248f577d</span>
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
              </div>
            </div>

            {/* Aiven Valkey */}
            <div className="p-8 bg-white rounded-3xl border border-slate-200 shadow-2xs hover:border-slate-300 transition">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 mb-5">
                <Zap className="w-6 h-6" />
              </div>
              <h4 className="text-base font-bold text-slate-900">Aiven Valkey</h4>
              <p className="text-xs text-slate-500 mt-2.5 leading-relaxed">
                Ultra-low latency Redis-compatible caching. Implements short-lived atomic slot reservation locks
                (<code className="bg-slate-100 px-1 py-0.5 rounded font-bold">SET NX PX</code>), API rate limiting, and 24-hour idempotency keys.
              </p>
              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] font-mono text-slate-500">
                <span>Cluster: valkey-262a7b9d</span>
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
              </div>
            </div>

            {/* Aiven Kafka */}
            <div className="p-8 bg-white rounded-3xl border border-slate-200 shadow-2xs hover:border-slate-300 transition">
              <div className="w-12 h-12 rounded-2xl bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600 mb-5">
                <Radio className="w-6 h-6" />
              </div>
              <h4 className="text-base font-bold text-slate-900">Aiven Kafka & Outbox</h4>
              <p className="text-xs text-slate-500 mt-2.5 leading-relaxed">
                Asynchronous event streaming. The outbox publisher streams versioned event contracts to
                <code className="bg-slate-100 px-1 py-0.5 rounded font-bold">appointment-created</code> and
                <code className="bg-slate-100 px-1 py-0.5 rounded font-bold">appointment-cancelled</code> topics for decoupled notification processing.
              </p>
              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] font-mono text-slate-500">
                <span>Cluster: kafka-12889e83</span>
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-10 border-t border-slate-100 text-center text-xs text-slate-400">
        <p>Schedula • Production-Style Appointment Scheduling SaaS • Built with Next.js & Aiven Cloud</p>
      </footer>
    </div>
  );
}
