'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Copy, Check, ExternalLink, Plus, Sparkles, Loader2 } from 'lucide-react';

interface Props {
  username: string;
  hasNoData: boolean;
}

export function DashboardClientActions({ username, hasNoData }: Props) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [provisioning, setProvisioning] = useState(false);

  const handleCopyLink = () => {
    const url = `${window.location.origin}/book/${username}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleProvisionStarter = async () => {
    try {
      setProvisioning(true);
      const res = await fetch('/api/dashboard/provision-starter', { method: 'POST' });
      if (res.ok) {
        router.refresh();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setProvisioning(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {hasNoData && (
        <button
          onClick={handleProvisionStarter}
          disabled={provisioning}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-50 text-purple-700 border border-purple-200 text-xs font-bold hover:bg-purple-100 transition shadow-2xs"
          title="Create standard 30-min consultation & Mon-Fri working schedule"
        >
          {provisioning ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5 text-purple-600" />
          )}
          <span>Generate Starter Services</span>
        </button>
      )}

      <button
        type="button"
        onClick={handleCopyLink}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition shadow-2xs"
      >
        {copied ? (
          <>
            <Check className="w-3.5 h-3.5 text-emerald-600" />
            <span className="text-emerald-700">Link Copied!</span>
          </>
        ) : (
          <>
            <Copy className="w-3.5 h-3.5 text-slate-400" />
            <span>Copy Link</span>
          </>
        )}
      </button>

      <a
        href={`/book/${username}`}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition shadow-2xs"
      >
        <span>Public Page</span>
        <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
      </a>

      <Link
        href="/dashboard/appointments"
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 shadow-sm transition"
      >
        <Plus className="w-4 h-4" />
        <span>New Appointment Type</span>
      </Link>
    </div>
  );
}
