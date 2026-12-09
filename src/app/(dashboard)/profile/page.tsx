'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api/client';
import { isRoomLive } from '@/lib/profile-progress';
import {
  UserProfileResponse,
  LifestyleProfileResponse,
  RoomListingResponse,
} from '@/lib/api/types';
import { formatINR, getModalityLabel, getSuburbLabel } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';
import { TrustBadge } from '@/components/ui/Badge';
import { Tabs } from '@/components/ui/Tabs';
import { Button } from '@/components/ui/Button';

export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfileResponse | null>(null);
  const [lifestyle, setLifestyle] = useState<LifestyleProfileResponse | null>(null);
  const [room, setRoom] = useState<RoomListingResponse | null>(null);
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'LIFESTYLE'>('OVERVIEW');
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const fetchProfile = async () => {
      setIsLoading(true);
      try {
        const [prof, life, roomRes] = await Promise.all([
          api.getMyProfile(),
          api.getMyLifestyle(),
          fetch('/api/v1/profiles/me/room').then((r) => (r.ok ? r.json() : null)).catch(() => null),
        ]);
        setProfile(prof);
        setLifestyle(life);
        if (roomRes && roomRes.room) setRoom(roomRes.room);
      } catch {
        // Fallback
      } finally {
        setIsLoading(false);
      }
    };
    fetchProfile();
  }, []);

  if (isLoading || !profile) {
    return (
      <div className="flex-1 flex items-center justify-center text-slate-400 font-bold p-6">
        Loading profile...
      </div>
    );
  }

  const modalityInfo = getModalityLabel(profile.modality);
  const locationLabel = profile.preferredSuburbs.map((s) => getSuburbLabel(s)).join(', ');

  const tabs = [
    { id: 'OVERVIEW', label: 'Overview' },
    { id: 'LIFESTYLE', label: '7-Vector Habits' },
  ];

  return (
    <div className="flex-1 max-w-2xl mx-auto w-full p-4 sm:p-6 text-left space-y-6">
      {/* 1. Profile Header Card */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center sm:items-start gap-5">
        <Avatar
          src={profile.avatarUrl}
          alt={profile.displayName}
          size="xl"
          verificationBadge={profile.verificationBadge}
        />

        <div className="flex-1 text-center sm:text-left">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                {profile.displayName}, {profile.age}
              </h1>
            </div>
            <TrustBadge
              type={profile.verificationBadge}
              affiliationName={profile.collegeOrCompany}
            />
          </div>

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-3">
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-brand-tint text-brand-tint-text border border-brand-primary/25">
              {modalityInfo.badge}
            </span>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-slate-100 text-slate-700">
              {locationLabel}
            </span>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-slate-100 text-slate-700">
              Budget: {formatINR(profile.minBudget)} - {formatINR(profile.maxBudget)}/mo
            </span>
          </div>

          {profile.bio && (
            <p className="text-xs text-slate-600 italic mt-3 leading-relaxed">
              &ldquo;{profile.bio}&rdquo;
            </p>
          )}
        </div>
      </div>

      {/* 2. Navigation Tabs */}
      <Tabs
        tabs={tabs}
        activeTab={activeTab}
        onSelect={(id) => setActiveTab(id as typeof activeTab)}
      />

      {/* TAB 1: Overview */}
      {activeTab === 'OVERVIEW' && (
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            Account &amp; Trust Credentials
          </h2>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                  ✓
                </span>
                <div>
                  <p className="font-bold text-slate-900">Phone Number Verified</p>
                  <p className="text-slate-500">+91 *******210 (Masked for DPDP compliance)</p>
                </div>
              </div>
              <span className="text-emerald-700 font-bold">Active</span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-full bg-sky-100 text-sky-700 flex items-center justify-center font-bold">
                  🛡
                </span>
                <div>
                  <p className="font-bold text-slate-900">Technopark Organization Domain</p>
                  <p className="text-slate-500">Verified via corporate email (@infosys.com)</p>
                </div>
              </div>
              <span className="text-sky-700 font-bold">Verified Professional</span>
            </div>
          </div>

          <div className="pt-4 flex items-center justify-between">
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push('/setup')}
            >
              Re-take Lifestyle Onboarding
            </Button>

            <Button
              variant="ghost"
              size="sm"
              className="text-rose-600 hover:bg-rose-50"
              onClick={() => router.push('/login')}
            >
              Sign Out
            </Button>
          </div>
        </div>
      )}

      {/* TAB 2: 7-Vector Lifestyle Habits */}
      {activeTab === 'LIFESTYLE' && lifestyle && (
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
              Active Lifestyle Profile
            </h2>
            <button
              type="button"
              onClick={() => router.push('/setup')}
              className="text-xs font-bold text-brand-tint-text hover:underline"
            >
              Edit Preferences &gt;
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
              <span className="text-slate-400 font-bold uppercase text-[10px]">1. Sleep Chronotype</span>
              <p className="font-bold text-slate-900">{lifestyle.sleep.pattern.replace('_', ' ')}</p>
              <p className="text-slate-500">Noise: {lifestyle.sleep.noiseSensitivity.replace('_', ' ')}</p>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
              <span className="text-slate-400 font-bold uppercase text-[10px]">2. Cleanliness</span>
              <p className="font-bold text-slate-900">{lifestyle.cleanliness.level} Level</p>
              <p className="text-slate-500">Dishes: {lifestyle.cleanliness.sinkRule.replace('_', ' ')}</p>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
              <span className="text-slate-400 font-bold uppercase text-[10px]">3. Diet</span>
              <p className="font-bold text-slate-900">{lifestyle.dietary.dietType.replace('_', ' ')}</p>
              <p className="text-slate-500">{lifestyle.dietary.kitchenPolicy.replace(/_/g, ' ')}</p>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
              <span className="text-slate-400 font-bold uppercase text-[10px]">4. Substances (Smoking)</span>
              <p className="font-bold text-slate-900">{lifestyle.substances.smokingHabit.replace(/_/g, ' ')}</p>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
              <span className="text-slate-400 font-bold uppercase text-[10px]">5. Financial Split</span>
              <p className="font-bold text-slate-900">{lifestyle.financial.rentPaymentHabit.replace(/_/g, ' ')}</p>
              <p className="text-slate-500">{lifestyle.financial.groceryTracking.replace(/_/g, ' ')}</p>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
              <span className="text-slate-400 font-bold uppercase text-[10px]">6. Work Rhythm</span>
              <p className="font-bold text-slate-900">{lifestyle.work.workMode} WFH Rhythm</p>
              <p className="text-slate-500">{lifestyle.work.workspacePreference.replace(/_/g, ' ')}</p>
            </div>
          </div>
        </div>
      )}

      {profile.modality === 'MODALITY_1' && !isRoomLive(room) && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 flex flex-wrap items-center justify-between gap-2"
        >
          <span>
            Your living modality is &ldquo;I have a room&rdquo;, but your room is not live yet. Fix your room details or update your living modality.
          </span>
          <button
            type="button"
            onClick={() => router.push('/profile/room')}
            className="font-extrabold underline text-rose-800"
          >
            Fix room details →
          </button>
        </div>
      )}

      {/* Room Details Entry */}
      <button
        type="button"
        onClick={() => router.push('/profile/room')}
        aria-label={isRoomLive(room) ? 'Edit room details' : 'Add room details'}
        className="w-full text-left bg-white rounded-3xl p-5 border border-slate-200 shadow-sm flex items-center justify-between gap-4 hover:border-slate-300 transition-colors cursor-pointer"
      >
        <div>
          <h2 className="text-sm font-bold text-slate-900">Room details</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Share your room specifications, photos, furnishings, and parking if you have a room.
          </p>
        </div>
        <span
          aria-hidden="true"
          className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center shrink-0"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </span>
      </button>
    </div>
  );
}
