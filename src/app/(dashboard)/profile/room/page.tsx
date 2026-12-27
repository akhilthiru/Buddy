'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { calculateRoomCompletion, isRoomLive, getRoomMissingRequiredFields } from '@/lib/profile-progress';
import { useAutoSave } from '@/lib/use-auto-save';
import type { AutoSaveState } from '@/lib/auto-save';
import { Button } from '@/components/ui/Button';

const FURNISHING_GROUPS = [
  {
    name: 'Living',
    items: [
      { id: 'tv', name: 'TV' },
      { id: 'sofa', name: 'Sofa' },
      { id: 'center_table', name: 'Center table' },
      { id: 'dining_table', name: 'Dining table' },
      { id: 'curtains', name: 'Curtains' },
    ],
  },
  {
    name: 'Kitchen',
    items: [
      { id: 'gas_stove', name: 'Gas stove' },
      { id: 'electric_stove', name: 'Electric stove' },
      { id: 'induction', name: 'Induction' },
      { id: 'fridge', name: 'Fridge' },
      { id: 'microwave', name: 'Microwave' },
      { id: 'water_purifier', name: 'Water purifier' },
      { id: 'chimney', name: 'Chimney' },
      { id: 'cookware_utensils', name: 'Cookware and utensils' },
      { id: 'gas_connection', name: 'Gas connection' },
    ],
  },
  {
    name: 'Appliances',
    items: [
      { id: 'washing_machine', name: 'Washing machine' },
      { id: 'ac', name: 'AC' },
      { id: 'fan', name: 'Fan' },
      { id: 'geyser', name: 'Geyser' },
      { id: 'heater', name: 'Heater' },
      { id: 'iron_box', name: 'Iron box' },
    ],
  },
  {
    name: 'Bedroom',
    items: [
      { id: 'bed', name: 'Bed' },
      { id: 'mattress', name: 'Mattress' },
      { id: 'wardrobe', name: 'Wardrobe' },
      { id: 'study_table', name: 'Study table' },
      { id: 'chair', name: 'Chair' },
    ],
  },
  {
    name: 'Utilities and services',
    items: [
      { id: 'wifi', name: 'Wi-Fi' },
      { id: 'water_24x7', name: '24x7 water supply' },
      { id: 'housekeeping', name: 'Housekeeping/maid' },
      { id: 'cook', name: 'Cook' },
      { id: 'power_backup', name: 'Power backup' },
      { id: 'lift', name: 'Lift' },
      { id: 'security_cctv', name: 'Security/CCTV' },
    ],
  },
];

const PROPERTY_TYPE_OPTIONS: Array<{ value: 'FLAT' | 'APARTMENT' | 'INDEPENDENT_HOUSE'; label: string }> = [
  { value: 'FLAT', label: 'Flat' },
  { value: 'APARTMENT', label: 'Apartment' },
  { value: 'INDEPENDENT_HOUSE', label: 'Independent house' },
];

const CONFIGURATION_OPTIONS: Array<{ value: '1_RK' | 'STUDIO' | '1_BHK' | '2_BHK' | '3_BHK' | '4_BHK_PLUS'; label: string }> = [
  { value: '1_RK', label: '1 RK' },
  { value: 'STUDIO', label: 'Studio' },
  { value: '1_BHK', label: '1 BHK' },
  { value: '2_BHK', label: '2 BHK' },
  { value: '3_BHK', label: '3 BHK' },
  { value: '4_BHK_PLUS', label: '4 BHK+' },
];

interface LocalRoomState {
  roomAvailable?: boolean;
  propertyType?: 'FLAT' | 'APARTMENT' | 'INDEPENDENT_HOUSE';
  configuration?: '1_RK' | 'STUDIO' | '1_BHK' | '2_BHK' | '3_BHK' | '4_BHK_PLUS';
  locationLocality?: string;
  locationCity?: string;
  monthlyRent?: number;
  securityDeposit?: number;
  maintenanceCharges?: number;
  utilityBilling?: 'INCLUDED' | 'SHARED' | 'SEPARATE';
  availableFrom?: string;
  minimumStayMonths?: number;
  maxOccupants?: number;
  bedsAvailable?: number;
  petsAllowed?: boolean;
  entryTimeType?: 'NONE' | 'CURFEW';
  entryCurfewTime?: string;
  visitorsPolicy?: 'YES' | 'NO' | 'DAY_ONLY';
  substancePolicy?: 'ALLOWED' | 'NOT_ALLOWED';
  cookingAllowed?: boolean;
  noticePeriodValue?: number;
  noticePeriodUnit?: 'DAYS' | 'MONTHS';
  photos: Array<{ id: string; photoUrl: string; orderIndex: number }>;
  furnishings: string[];
  parking?: 'NONE' | 'BIKE' | 'CAR' | 'BOTH';
}

export default function ProfileRoomPage() {
  const router = useRouter();
  const [room, setRoom] = useState<LocalRoomState>({
    roomAvailable: false,
    photos: [],
    furnishings: [],
  });
  const [profileModality, setProfileModality] = useState<string>('');
  const roomRef = useRef<LocalRoomState>(room);
  roomRef.current = room;

  useEffect(() => {
    const load = async () => {
      try {
        const [roomRes, profRes] = await Promise.all([
          fetch('/api/v1/profiles/me/room'),
          fetch('/api/v1/profiles/me'),
        ]);
        if (roomRes.ok) {
          const data = await roomRes.json();
          if (data.room) setRoom(data.room);
        }
        if (profRes.ok) {
          const prof = await profRes.json();
          if (prof?.modality) setProfileModality(prof.modality);
        }
      } catch {
        // Fallback when offline/mocked
      }
    };
    load();
  }, []);

  const comp = calculateRoomCompletion(room);
  const isAvailable = room.roomAvailable === true;
  const missing = getRoomMissingRequiredFields(room);
  const roomIsLive = isRoomLive(room);

  const putRoomPartial = async (
    updates: Record<string, any>,
    ctx?: { signal?: AbortSignal; keepalive?: boolean }
  ) => {
    const res = await fetch('/api/v1/profiles/me/room', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
      signal: ctx?.signal,
      keepalive: Boolean(ctx?.keepalive),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.detail || data.title || 'Failed to save room details');
    }
    if (data.room) {
      setRoom((prev) => ({
        ...prev,
        ...data.room,
      }));
    }
  };

  const availabilityAutoSave = useAutoSave({
    debounceMs: 0,
    getPayload: () => ({ roomAvailable: roomRef.current.roomAvailable === true }),
    saveFn: putRoomPartial,
  });

  const buildingAutoSave = useAutoSave({
    debounceMs: 800,
    getPayload: () => ({
      propertyType: roomRef.current.propertyType,
      configuration: roomRef.current.configuration,
      locationLocality: roomRef.current.locationLocality?.trim() ?? '',
      locationCity: roomRef.current.locationCity?.trim() ?? '',
    }),
    validate: (raw) => {
      const valid: Record<string, any> = {};
      if (raw.propertyType) valid.propertyType = raw.propertyType;
      if (raw.configuration) valid.configuration = raw.configuration;
      if (raw.locationLocality !== undefined) valid.locationLocality = raw.locationLocality;
      if (raw.locationCity !== undefined) valid.locationCity = raw.locationCity;
      return { validPayload: valid };
    },
    saveFn: putRoomPartial,
  });

  const rentTermsAutoSave = useAutoSave({
    debounceMs: 800,
    getPayload: () => ({
      monthlyRent: roomRef.current.monthlyRent,
      securityDeposit: roomRef.current.securityDeposit,
      maintenanceCharges: roomRef.current.maintenanceCharges,
      utilityBilling: roomRef.current.utilityBilling,
      availableFrom: roomRef.current.availableFrom,
      minimumStayMonths: roomRef.current.minimumStayMonths,
    }),
    validate: (raw) => {
      const valid: Record<string, any> = {};
      const errors: string[] = [];
      if (raw.monthlyRent !== undefined) {
        if (Number.isFinite(raw.monthlyRent) && raw.monthlyRent > 0) valid.monthlyRent = raw.monthlyRent;
        else errors.push('Monthly rent must be greater than 0.');
      }
      if (raw.securityDeposit !== undefined) {
        if (Number.isFinite(raw.securityDeposit) && raw.securityDeposit >= 0) valid.securityDeposit = raw.securityDeposit;
        else errors.push('Security deposit cannot be negative.');
      }
      if (raw.maintenanceCharges !== undefined) {
        if (Number.isFinite(raw.maintenanceCharges) && raw.maintenanceCharges >= 0) valid.maintenanceCharges = raw.maintenanceCharges;
        else errors.push('Maintenance cannot be negative.');
      }
      if (raw.utilityBilling) valid.utilityBilling = raw.utilityBilling;
      if (raw.availableFrom) valid.availableFrom = raw.availableFrom;
      if (raw.minimumStayMonths !== undefined) {
        if (Number.isInteger(raw.minimumStayMonths) && raw.minimumStayMonths >= 1) valid.minimumStayMonths = raw.minimumStayMonths;
        else errors.push('Minimum stay must be a whole number >= 1.');
      }
      return { validPayload: valid, errorMessage: errors.join(' ') };
    },
    saveFn: putRoomPartial,
  });

  const occupancyAutoSave = useAutoSave({
    debounceMs: 800,
    getPayload: () => ({
      maxOccupants: roomRef.current.maxOccupants,
      bedsAvailable: roomRef.current.bedsAvailable,
    }),
    validate: (raw) => {
      const valid: Record<string, any> = {};
      const errors: string[] = [];
      if (raw.maxOccupants !== undefined) {
        if (Number.isInteger(raw.maxOccupants) && raw.maxOccupants >= 2) valid.maxOccupants = raw.maxOccupants;
        else errors.push('Max occupants must be a whole number >= 2.');
      }
      if (raw.bedsAvailable !== undefined) {
        if (!Number.isInteger(raw.bedsAvailable) || raw.bedsAvailable < 1) {
          errors.push('Beds available must be a whole number >= 1.');
        } else if (typeof valid.maxOccupants === 'number' && raw.bedsAvailable > valid.maxOccupants) {
          errors.push('Beds available cannot exceed max occupants.');
        } else {
          valid.bedsAvailable = raw.bedsAvailable;
        }
      }
      return { validPayload: valid, errorMessage: errors.join(' ') };
    },
    saveFn: putRoomPartial,
  });

  const houseRulesAutoSave = useAutoSave({
    debounceMs: 800,
    getPayload: () => ({
      petsAllowed: roomRef.current.petsAllowed,
      cookingAllowed: roomRef.current.cookingAllowed,
      visitorsPolicy: roomRef.current.visitorsPolicy,
      substancePolicy: roomRef.current.substancePolicy,
      entryTimeType: roomRef.current.entryTimeType,
      entryCurfewTime: roomRef.current.entryCurfewTime?.trim(),
      noticePeriodValue: roomRef.current.noticePeriodValue,
      noticePeriodUnit: roomRef.current.noticePeriodUnit || 'MONTHS',
    }),
    validate: (raw) => {
      const valid: Record<string, any> = {};
      const errors: string[] = [];
      if (typeof raw.petsAllowed === 'boolean') valid.petsAllowed = raw.petsAllowed;
      if (typeof raw.cookingAllowed === 'boolean') valid.cookingAllowed = raw.cookingAllowed;
      if (raw.visitorsPolicy) valid.visitorsPolicy = raw.visitorsPolicy;
      if (raw.substancePolicy) valid.substancePolicy = raw.substancePolicy;
      if (raw.entryTimeType === 'NONE') {
        valid.entryTimeType = 'NONE';
      } else if (raw.entryTimeType === 'CURFEW') {
        if (raw.entryCurfewTime) {
          valid.entryTimeType = 'CURFEW';
          valid.entryCurfewTime = raw.entryCurfewTime;
        } else {
          errors.push('Please select a curfew time.');
        }
      }
      if (raw.noticePeriodValue !== undefined) {
        if (Number.isInteger(raw.noticePeriodValue) && raw.noticePeriodValue >= 0) {
          valid.noticePeriodValue = raw.noticePeriodValue;
          valid.noticePeriodUnit = raw.noticePeriodUnit || 'MONTHS';
        } else {
          errors.push('Notice period must be a non-negative whole number.');
        }
      }
      return { validPayload: valid, errorMessage: errors.join(' ') };
    },
    saveFn: putRoomPartial,
  });

  const furnishingAutoSave = useAutoSave({
    debounceMs: 0,
    getPayload: () => ({ furnishings: roomRef.current.furnishings }),
    saveFn: putRoomPartial,
  });

  const parkingAutoSave = useAutoSave({
    debounceMs: 0,
    getPayload: () => ({ parking: roomRef.current.parking }),
    validate: (raw) => ({ validPayload: raw.parking ? { parking: raw.parking } : null }),
    saveFn: putRoomPartial,
  });

  const renderSaveStatus = (st: AutoSaveState, onRetry: () => void) => {
    if (st.status === 'saving') {
      return <span className="text-xs font-semibold text-slate-500">Saving...</span>;
    }
    if (st.status === 'saved') {
      return <span className="text-xs font-bold text-emerald-700">Saved</span>;
    }
    if (st.status === 'error') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700">
          <span>{st.errorMessage || 'Save failed'}</span>
          {st.canRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px] font-extrabold hover:bg-rose-200"
            >
              Retry
            </button>
          )}
        </span>
      );
    }
    return null;
  };

  const toggleFurnishing = (id: string) => {
    const nextFurnishings = room.furnishings.includes(id)
      ? room.furnishings.filter((f) => f !== id)
      : [...room.furnishings, id];
    const next = { ...room, furnishings: nextFurnishings };
    roomRef.current = next;
    setRoom(next);
    furnishingAutoSave.saveNow({ payloadOverride: { furnishings: nextFurnishings } });
  };

  const renderRing = (pct: number) => {
    const radius = 9;
    const circ = 2 * Math.PI * radius;
    const offset = circ * (1 - pct / 100);
    return (
      <span className="inline-flex items-center justify-center w-6 h-6" aria-label={`${pct}% complete`}>
        <svg viewBox="0 0 24 24" className="w-6 h-6">
          <circle cx="12" cy="12" r={radius} fill="none" stroke="#E2E8F0" strokeWidth="2.75" />
          {pct > 0 && (
            <circle
              cx="12"
              cy="12"
              r={radius}
              fill="none"
              stroke={pct >= 100 ? '#10B981' : '#FF6B4A'}
              strokeWidth="2.75"
              strokeLinecap="round"
              transform="rotate(-90 12 12)"
              strokeDasharray={circ.toFixed(2)}
              strokeDashoffset={offset.toFixed(2)}
            />
          )}
        </svg>
      </span>
    );
  };

  return (
    <div className="flex-1 max-w-2xl mx-auto w-full p-4 sm:p-6 text-left space-y-5">
      <div className="flex items-center justify-between">
        <Button variant="outline" size="sm" onClick={() => router.push('/profile')}>
          ← Back to Profile
        </Button>
        <span className="text-xs font-semibold text-slate-500">Property details only</span>
      </div>

      {profileModality === 'MODALITY_1' && !roomIsLive && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700"
        >
          Your Living modality is &ldquo;I have a room&rdquo;, but your room is not live yet. Set Room available to Yes and fill all required fields, or update your Living modality in Profile.
        </div>
      )}

      {/* Room Strength Card */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h1 className="text-base font-extrabold text-slate-900">Room Strength</h1>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-brand-tint text-brand-tint-text">
              {comp.percentage}%
            </span>
          </div>
          <span className="text-xs font-bold text-slate-500">
            {comp.completedFields} of {comp.totalFields} fields
          </span>
        </div>
        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-brand-primary rounded-full transition-all"
            style={{ width: `${comp.percentage}%` }}
          />
        </div>
      </div>

      {/* First Field: Room available (Yes / No) */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-base font-extrabold text-slate-900">Room available</h2>
            {renderSaveStatus(availabilityAutoSave.saveState, availabilityAutoSave.retry)}
          </div>
        </div>
        <p className="text-xs text-slate-500">
          Turn on when your room is available to flatmates. Turning off pauses editing and hides the room in Match while keeping your saved details.
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          {[true, false].map((val) => {
            const active = isAvailable === val;
            return (
              <button
                key={String(val)}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  const next = { ...room, roomAvailable: val };
                  roomRef.current = next;
                  setRoom(next);
                  availabilityAutoSave.saveNow({ payloadOverride: { roomAvailable: val }, skipValidate: true });
                }}
                className={`py-2.5 px-4 rounded-xl border text-xs font-extrabold ${
                  active ? 'border-brand-primary bg-brand-tint text-brand-tint-text' : 'border-slate-200 text-slate-700'
                }`}
              >
                {val ? 'Yes' : 'No'}
              </button>
            );
          })}
        </div>
      </div>

      <fieldset
        disabled={!isAvailable}
        aria-disabled={!isAvailable}
        className={`space-y-5 border-0 p-0 m-0 min-w-0 ${!isAvailable ? 'opacity-50 pointer-events-none select-none' : ''}`}
      >
      {/* 1. Building */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-base font-extrabold text-slate-900">Building</h2>
            {renderSaveStatus(buildingAutoSave.saveState, buildingAutoSave.retry)}
          </div>
          {renderRing(comp.sections.building.percentage)}
        </div>
        <div className="space-y-2">
          <span className="text-xs font-bold text-slate-600 block">Property type</span>
          <div className={`grid grid-cols-3 gap-2 rounded-xl p-1 ${isAvailable && missing.propertyType ? 'border border-rose-500 bg-rose-50/50' : ''}`}>
            {PROPERTY_TYPE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  const next = { ...room, propertyType: opt.value };
                  roomRef.current = next;
                  setRoom(next);
                  buildingAutoSave.saveNow();
                }}
                className={`p-2.5 rounded-xl border text-center text-xs font-bold ${
                  room.propertyType === opt.value ? 'border-brand-primary bg-brand-tint' : 'border-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <span className="text-xs font-bold text-slate-600 block">Configuration</span>
          <div className={`grid grid-cols-3 sm:grid-cols-6 gap-2 rounded-xl p-1 ${isAvailable && missing.configuration ? 'border border-rose-500 bg-rose-50/50' : ''}`}>
            {CONFIGURATION_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  const next = { ...room, configuration: opt.value };
                  roomRef.current = next;
                  setRoom(next);
                  buildingAutoSave.saveNow();
                }}
                className={`p-2 rounded-xl border text-center text-xs font-bold ${
                  room.configuration === opt.value ? 'border-brand-primary bg-brand-tint' : 'border-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            placeholder="Locality (e.g. Kazhakkoottam)"
            value={room.locationLocality || ''}
            onChange={(e) => {
              const next = { ...room, locationLocality: e.target.value };
              roomRef.current = next;
              setRoom(next);
              buildingAutoSave.schedule();
            }}
            onBlur={() => buildingAutoSave.flush()}
            className={`px-3 py-2 border rounded-xl text-sm ${
              isAvailable && missing.locationLocality ? 'border-rose-500 bg-rose-50' : 'border-slate-200'
            }`}
          />
          <input
            type="text"
            placeholder="City (e.g. Thiruvananthapuram)"
            value={room.locationCity || ''}
            onChange={(e) => {
              const next = { ...room, locationCity: e.target.value };
              roomRef.current = next;
              setRoom(next);
              buildingAutoSave.schedule();
            }}
            onBlur={() => buildingAutoSave.flush()}
            className={`px-3 py-2 border rounded-xl text-sm ${
              isAvailable && missing.locationCity ? 'border-rose-500 bg-rose-50' : 'border-slate-200'
            }`}
          />
        </div>
        {isAvailable && (missing.propertyType || missing.configuration || missing.locationLocality || missing.locationCity) && (
          <p className="text-xs font-bold text-rose-700">
            Required for live room: property type, configuration, locality, and city.
          </p>
        )}
      </div>

      {/* 2. Rent and terms */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-base font-extrabold text-slate-900">Rent and terms</h2>
            {renderSaveStatus(rentTermsAutoSave.saveState, rentTermsAutoSave.retry)}
          </div>
          {renderRing(comp.sections.rentTerms.percentage)}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="number"
            placeholder="Monthly Rent (₹)"
            value={room.monthlyRent || ''}
            onChange={(e) => {
              const next = { ...room, monthlyRent: e.target.value === '' ? undefined : Number(e.target.value) };
              roomRef.current = next;
              setRoom(next);
              rentTermsAutoSave.schedule();
            }}
            onBlur={() => rentTermsAutoSave.flush()}
            className="px-3 py-2 border border-slate-200 rounded-xl text-sm"
          />
          <input
            type="number"
            placeholder="Security Deposit (₹)"
            value={room.securityDeposit ?? ''}
            onChange={(e) => {
              const next = { ...room, securityDeposit: e.target.value === '' ? undefined : Number(e.target.value) };
              roomRef.current = next;
              setRoom(next);
              rentTermsAutoSave.schedule();
            }}
            onBlur={() => rentTermsAutoSave.flush()}
            className="px-3 py-2 border border-slate-200 rounded-xl text-sm"
          />
          <input
            type="number"
            placeholder="Maintenance (₹/mo)"
            value={room.maintenanceCharges ?? ''}
            onChange={(e) => {
              const next = { ...room, maintenanceCharges: e.target.value === '' ? undefined : Number(e.target.value) };
              roomRef.current = next;
              setRoom(next);
              rentTermsAutoSave.schedule();
            }}
            onBlur={() => rentTermsAutoSave.flush()}
            className="px-3 py-2 border border-slate-200 rounded-xl text-sm"
          />
        </div>
        <div className="grid grid-cols-3 gap-2">
          {(['INCLUDED', 'SHARED', 'SEPARATE'] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => {
                const next = { ...room, utilityBilling: opt };
                roomRef.current = next;
                setRoom(next);
                rentTermsAutoSave.saveNow();
              }}
              className={`py-2 px-3 rounded-xl border text-xs font-bold capitalize ${
                room.utilityBilling === opt ? 'border-brand-primary bg-brand-tint' : 'border-slate-200'
              }`}
            >
              Bills: {opt.toLowerCase()}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="date"
            value={room.availableFrom || ''}
            onChange={(e) => {
              const next = { ...room, availableFrom: e.target.value };
              roomRef.current = next;
              setRoom(next);
              rentTermsAutoSave.saveNow();
            }}
            className="px-3 py-2 border border-slate-200 rounded-xl text-sm"
          />
          <input
            type="number"
            min={1}
            step={1}
            placeholder="Minimum stay (months)"
            value={room.minimumStayMonths ?? ''}
            onChange={(e) => {
              const next = { ...room, minimumStayMonths: e.target.value === '' ? undefined : Number(e.target.value) };
              roomRef.current = next;
              setRoom(next);
              rentTermsAutoSave.schedule();
            }}
            onBlur={() => rentTermsAutoSave.flush()}
            className="px-3 py-2 border border-slate-200 rounded-xl text-sm"
          />
        </div>
      </div>

      {/* 3. Occupancy */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-base font-extrabold text-slate-900">Occupancy</h2>
            {renderSaveStatus(occupancyAutoSave.saveState, occupancyAutoSave.retry)}
          </div>
          {renderRing(comp.sections.occupancy.percentage)}
        </div>
        <div className="flex flex-wrap gap-2">
          {[2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => {
                const next = { ...room, maxOccupants: n };
                roomRef.current = next;
                setRoom(next);
                occupancyAutoSave.saveNow();
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border ${
                room.maxOccupants !== undefined && (n === 5 ? room.maxOccupants >= 5 : room.maxOccupants === n)
                  ? 'border-brand-primary bg-brand-tint'
                  : 'border-slate-200'
              }`}
            >
              {n === 5 ? '5+' : n} people
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="number"
            min={2}
            step={1}
            placeholder="Preferred max occupants (2 to 5+)"
            value={room.maxOccupants ?? ''}
            onChange={(e) => {
              const next = { ...room, maxOccupants: e.target.value === '' ? undefined : Number(e.target.value) };
              roomRef.current = next;
              setRoom(next);
              occupancyAutoSave.schedule();
            }}
            onBlur={() => occupancyAutoSave.flush()}
            className="px-3 py-2 border border-slate-200 rounded-xl text-sm"
          />
          <input
            type="number"
            min={1}
            step={1}
            placeholder="Beds available"
            value={room.bedsAvailable ?? ''}
            onChange={(e) => {
              const next = { ...room, bedsAvailable: e.target.value === '' ? undefined : Number(e.target.value) };
              roomRef.current = next;
              setRoom(next);
              occupancyAutoSave.schedule();
            }}
            onBlur={() => occupancyAutoSave.flush()}
            className="px-3 py-2 border border-slate-200 rounded-xl text-sm"
          />
        </div>
      </div>

      {/* 4. House rules */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-base font-extrabold text-slate-900">House rules</h2>
            {renderSaveStatus(houseRulesAutoSave.saveState, houseRulesAutoSave.retry)}
          </div>
          {renderRing(comp.sections.houseRules.percentage)}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="space-y-1.5">
            <span className="font-bold text-slate-600 block">Pets allowed</span>
            <div className="flex gap-2">
              {([true, false] as const).map((val) => (
                <button
                  key={String(val)}
                  type="button"
                  onClick={() => {
                    const next = { ...room, petsAllowed: val };
                    roomRef.current = next;
                    setRoom(next);
                    houseRulesAutoSave.saveNow();
                  }}
                  className={`flex-1 py-2 rounded-xl border font-bold ${
                    room.petsAllowed === val ? 'border-brand-primary bg-brand-tint' : 'border-slate-200'
                  }`}
                >
                  {val ? 'Yes' : 'No'}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <span className="font-bold text-slate-600 block">Cooking allowed</span>
            <div className="flex gap-2">
              {([true, false] as const).map((val) => (
                <button
                  key={String(val)}
                  type="button"
                  onClick={() => {
                    const next = { ...room, cookingAllowed: val };
                    roomRef.current = next;
                    setRoom(next);
                    houseRulesAutoSave.saveNow();
                  }}
                  className={`flex-1 py-2 rounded-xl border font-bold ${
                    room.cookingAllowed === val ? 'border-brand-primary bg-brand-tint' : 'border-slate-200'
                  }`}
                >
                  {val ? 'Yes' : 'No'}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <span className="font-bold text-slate-600 block">Visitors in the property</span>
            <div className="flex gap-2">
              {(['YES', 'DAY_ONLY', 'NO'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    const next = { ...room, visitorsPolicy: opt };
                    roomRef.current = next;
                    setRoom(next);
                    houseRulesAutoSave.saveNow();
                  }}
                  className={`flex-1 py-2 rounded-xl border font-bold ${
                    room.visitorsPolicy === opt ? 'border-brand-primary bg-brand-tint' : 'border-slate-200'
                  }`}
                >
                  {opt === 'DAY_ONLY' ? 'Day only' : opt === 'YES' ? 'Yes' : 'No'}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <span className="font-bold text-slate-600 block">Smoking or drinking inside property</span>
            <div className="flex gap-2">
              {(['ALLOWED', 'NOT_ALLOWED'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    const next = { ...room, substancePolicy: opt };
                    roomRef.current = next;
                    setRoom(next);
                    houseRulesAutoSave.saveNow();
                  }}
                  className={`flex-1 py-2 rounded-xl border font-bold ${
                    room.substancePolicy === opt ? 'border-brand-primary bg-brand-tint' : 'border-slate-200'
                  }`}
                >
                  {opt === 'ALLOWED' ? 'Allowed' : 'Not allowed'}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <span className="font-bold text-slate-600 block">Entry time restriction</span>
            <div className="flex gap-2">
              {(['NONE', 'CURFEW'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    const next = { ...room, entryTimeType: opt };
                    roomRef.current = next;
                    setRoom(next);
                    houseRulesAutoSave.saveNow();
                  }}
                  className={`flex-1 py-2 rounded-xl border font-bold ${
                    room.entryTimeType === opt ? 'border-brand-primary bg-brand-tint' : 'border-slate-200'
                  }`}
                >
                  {opt === 'NONE' ? 'None' : 'Curfew'}
                </button>
              ))}
            </div>
            {room.entryTimeType === 'CURFEW' && (
              <input
                type="time"
                value={room.entryCurfewTime || ''}
                onChange={(e) => {
                  const next = { ...room, entryCurfewTime: e.target.value };
                  roomRef.current = next;
                  setRoom(next);
                  houseRulesAutoSave.saveNow();
                }}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              />
            )}
          </div>
          <div className="space-y-1.5">
            <span className="font-bold text-slate-600 block">Notice period</span>
            <div className="flex gap-2">
              <input
                type="number"
                min={0}
                step={1}
                placeholder="Number"
                value={room.noticePeriodValue ?? ''}
                onChange={(e) => {
                  const next = { ...room, noticePeriodValue: e.target.value === '' ? undefined : Number(e.target.value) };
                  roomRef.current = next;
                  setRoom(next);
                  houseRulesAutoSave.schedule();
                }}
                onBlur={() => houseRulesAutoSave.flush()}
                className="w-1/2 px-3 py-2 border border-slate-200 rounded-xl text-sm"
              />
              <select
                value={room.noticePeriodUnit || 'MONTHS'}
                onChange={(e) => {
                  const next = { ...room, noticePeriodUnit: e.target.value as 'DAYS' | 'MONTHS' };
                  roomRef.current = next;
                  setRoom(next);
                  if (next.noticePeriodValue !== undefined) houseRulesAutoSave.saveNow();
                }}
                className="w-1/2 px-3 py-2 border border-slate-200 rounded-xl text-sm bg-white"
              >
                <option value="DAYS">Days</option>
                <option value="MONTHS">Months</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Photos */}
      <div
        className={`bg-white rounded-3xl p-5 border shadow-sm space-y-3 ${
          isAvailable && missing.photos ? 'border-rose-500' : 'border-slate-200'
        }`}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-slate-900">Photos</h2>
          {renderRing(comp.sections.photos.percentage)}
        </div>
        <p className="text-xs text-slate-500">Upload multiple photos. At least 2 photos are required for a live room.</p>
        {isAvailable && missing.photos && (
          <p className="text-xs font-bold text-rose-700">
            At least 2 photos required ({missing.photoCount} of 2 added).
          </p>
        )}
      </div>

      {/* 6. Furnishing */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-base font-extrabold text-slate-900">Furnishing</h2>
            {renderSaveStatus(furnishingAutoSave.saveState, furnishingAutoSave.retry)}
          </div>
          {renderRing(comp.sections.furnishing.percentage)}
        </div>
        {FURNISHING_GROUPS.map((group) => (
          <div key={group.name} className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">{group.name}</h3>
            <div className="flex flex-wrap gap-2">
              {group.items.map((item) => {
                const selected = room.furnishings.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleFurnishing(item.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
                      selected
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-800 border-slate-200'
                    }`}
                  >
                    {item.name} {selected ? '×' : '+'}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* 7. Parking */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-base font-extrabold text-slate-900">Parking</h2>
            {renderSaveStatus(parkingAutoSave.saveState, parkingAutoSave.retry)}
          </div>
          {renderRing(comp.sections.parking.percentage)}
        </div>
        <div className="grid grid-cols-4 gap-2">
          {(['NONE', 'BIKE', 'CAR', 'BOTH'] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => {
                const next = { ...room, parking: opt };
                roomRef.current = next;
                setRoom(next);
                parkingAutoSave.saveNow();
              }}
              className={`py-2 px-3 rounded-xl border text-xs font-bold capitalize ${
                room.parking === opt ? 'border-brand-primary bg-brand-tint' : 'border-slate-200'
              }`}
            >
              {opt.toLowerCase()}
            </button>
          ))}
        </div>
      </div>
      </fieldset>
    </div>
  );
}

