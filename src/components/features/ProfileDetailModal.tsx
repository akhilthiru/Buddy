import React, { useState } from 'react';
import { formatINR, getModalityLabel, getSuburbLabel } from '@/lib/utils';
import { isRoomLive } from '@/lib/profile-progress';
import { CandidateDetailResponse } from '@/lib/api/types';
import { Drawer } from '@/components/ui/Drawer';
import { TrustBadge } from '@/components/ui/Badge';
import { CompatibilityBadge } from './CompatibilityBadge';
import { Button } from '@/components/ui/Button';

export interface ProfileDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  detail: CandidateDetailResponse;
  onLike?: () => void;
  onPass?: () => void;
  onReport?: () => void;
  onBlock?: () => void;
}

export const ProfileDetailModal: React.FC<ProfileDetailModalProps> = ({
  isOpen,
  onClose,
  detail,
  onLike,
  onPass,
  onReport,
  onBlock,
}) => {
  const { profile, compatibility, roomListing } = detail;
  const hasLiveRoom = Boolean(roomListing && isRoomLive(roomListing));
  const [viewMode, setViewMode] = useState<'profile' | 'room'>('profile');
  const modalityInfo = getModalityLabel(profile.modality);
  const locationLabel = profile.preferredSuburbs
    .map((s) => getSuburbLabel(s))
    .join(', ');

  const vectorRows = [
    {
      key: 'sleep',
      name: 'Sleep & Rhythm',
      data: compatibility.vectors.sleep,
    },
    {
      key: 'cleanliness',
      name: 'Cleanliness',
      data: compatibility.vectors.cleanliness,
    },
    {
      key: 'dietary',
      name: 'Diet & Kitchen Policy',
      data: compatibility.vectors.dietary,
    },
    {
      key: 'social',
      name: 'Guests & Social Policy',
      data: compatibility.vectors.social,
    },
    {
      key: 'substances',
      name: 'Substances (Smoking/Alcohol)',
      data: compatibility.vectors.substances,
    },
    {
      key: 'financial',
      name: 'Rent & Expense Splitting',
      data: compatibility.vectors.financial,
    },
    {
      key: 'work',
      name: 'Work Rhythm & Noise',
      data: compatibility.vectors.work,
    },
  ];

  return (
    <Drawer isOpen={isOpen} onClose={onClose} title={viewMode === 'room' && hasLiveRoom && roomListing ? 'Room Details' : `${profile.displayName}'s Profile`}>
      <div className="space-y-6 pb-20 text-left">
        {hasLiveRoom && roomListing && (
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={() => setViewMode((m) => (m === 'room' ? 'profile' : 'room'))}
              aria-label={viewMode === 'room' ? 'View profile' : 'View room'}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border flex items-center gap-1.5 ${
                viewMode === 'room'
                  ? 'bg-brand-primary text-brand-on-primary border-brand-primary'
                  : 'bg-white text-slate-800 border-slate-200'
              }`}
            >
              {viewMode === 'room' ? (
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              ) : (
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                  <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                  <polyline points="9 22 9 12 15 12 15 22" />
                </svg>
              )}
              <span>{viewMode === 'room' ? 'View profile' : 'View room'}</span>
            </button>
          </div>
        )}

        {viewMode === 'room' && hasLiveRoom && roomListing ? (
          <div className="space-y-4">
            {roomListing.photos && roomListing.photos.length > 0 && (
              <div className="grid grid-cols-2 gap-2">
                {roomListing.photos.map((ph) => (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    key={ph.id}
                    src={ph.photoUrl}
                    alt="Room photo"
                    className="w-full h-36 object-cover rounded-xl border border-slate-200"
                  />
                ))}
              </div>
            )}

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Property Details
              </h4>
              <div className="grid grid-cols-2 gap-3 text-xs">
                {roomListing.propertyType && (
                  <div>
                    <span className="text-slate-400 block">Building Type:</span>
                    <strong className="text-slate-800">{roomListing.propertyType.replace(/_/g, ' ')}</strong>
                  </div>
                )}
                {roomListing.configuration && (
                  <div>
                    <span className="text-slate-400 block">Configuration:</span>
                    <strong className="text-slate-800">{roomListing.configuration.replace('_PLUS', '+').replace(/_/g, ' ')}</strong>
                  </div>
                )}
                {(roomListing.locationLocality || roomListing.locationCity || roomListing.locationSuburb) && (
                  <div className="col-span-2">
                    <span className="text-slate-400 block">Location:</span>
                    <strong className="text-slate-800">
                      {[roomListing.locationLocality, roomListing.locationCity].filter(Boolean).join(', ') || roomListing.locationSuburb}
                    </strong>
                  </div>
                )}
                {roomListing.monthlyRent > 0 && (
                  <div>
                    <span className="text-slate-400 block">Rent:</span>
                    <strong className="text-brand-tint-text">{formatINR(roomListing.monthlyRent)}/mo</strong>
                  </div>
                )}
                {typeof roomListing.securityDeposit === 'number' && (roomListing.monthlyRent > 0 || roomListing.securityDeposit > 0) && (
                  <div>
                    <span className="text-slate-400 block">Deposit:</span>
                    <strong className="text-slate-800">{formatINR(roomListing.securityDeposit)}</strong>
                  </div>
                )}
                {typeof roomListing.maintenanceCharges === 'number' && (
                  <div>
                    <span className="text-slate-400 block">Maintenance:</span>
                    <strong className="text-slate-800">{formatINR(roomListing.maintenanceCharges)}/mo</strong>
                  </div>
                )}
                {roomListing.utilityBilling && (
                  <div>
                    <span className="text-slate-400 block">Electricity &amp; Water:</span>
                    <strong className="text-slate-800 capitalize">{roomListing.utilityBilling.toLowerCase()}</strong>
                  </div>
                )}
                {roomListing.availableFrom && (
                  <div>
                    <span className="text-slate-400 block">Available From:</span>
                    <strong className="text-slate-800">{roomListing.availableFrom}</strong>
                  </div>
                )}
                {typeof roomListing.minimumStayMonths === 'number' && roomListing.minimumStayMonths >= 1 && (
                  <div>
                    <span className="text-slate-400 block">Minimum Stay:</span>
                    <strong className="text-slate-800">{roomListing.minimumStayMonths} months</strong>
                  </div>
                )}
                {typeof roomListing.maxOccupants === 'number' && roomListing.maxOccupants >= 2 && (
                  <div>
                    <span className="text-slate-400 block">Max Occupants:</span>
                    <strong className="text-slate-800">{roomListing.maxOccupants}</strong>
                  </div>
                )}
                {typeof roomListing.bedsAvailable === 'number' && roomListing.bedsAvailable >= 1 && (
                  <div>
                    <span className="text-slate-400 block">Beds Available:</span>
                    <strong className="text-slate-800">{roomListing.bedsAvailable}</strong>
                  </div>
                )}
                {roomListing.parking && (
                  <div>
                    <span className="text-slate-400 block">Parking:</span>
                    <strong className="text-slate-800">{roomListing.parking}</strong>
                  </div>
                )}
              </div>

              {(typeof roomListing.petsAllowed === 'boolean' ||
                roomListing.entryTimeType ||
                roomListing.visitorsPolicy ||
                roomListing.substancePolicy ||
                typeof roomListing.cookingAllowed === 'boolean' ||
                (typeof roomListing.noticePeriodValue === 'number' && roomListing.noticePeriodUnit)) && (
                <div className="pt-2 border-t border-slate-200">
                  <h5 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">House Rules</h5>
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    {typeof roomListing.petsAllowed === 'boolean' && (
                      <div><span className="text-slate-400 block">Pets allowed:</span><strong className="text-slate-800">{roomListing.petsAllowed ? 'Yes' : 'No'}</strong></div>
                    )}
                    {roomListing.entryTimeType && (
                      <div><span className="text-slate-400 block">Entry time:</span><strong className="text-slate-800">{roomListing.entryTimeType === 'CURFEW' ? `Curfew (${roomListing.entryCurfewTime || ''})` : 'None'}</strong></div>
                    )}
                    {roomListing.visitorsPolicy && (
                      <div><span className="text-slate-400 block">Visitors:</span><strong className="text-slate-800">{roomListing.visitorsPolicy.replace('_', ' ')}</strong></div>
                    )}
                    {roomListing.substancePolicy && (
                      <div><span className="text-slate-400 block">Smoking / drinking:</span><strong className="text-slate-800">{roomListing.substancePolicy.replace('_', ' ')}</strong></div>
                    )}
                    {typeof roomListing.cookingAllowed === 'boolean' && (
                      <div><span className="text-slate-400 block">Cooking allowed:</span><strong className="text-slate-800">{roomListing.cookingAllowed ? 'Yes' : 'No'}</strong></div>
                    )}
                    {typeof roomListing.noticePeriodValue === 'number' && roomListing.noticePeriodUnit && (
                      <div><span className="text-slate-400 block">Notice period:</span><strong className="text-slate-800">{`${roomListing.noticePeriodValue} ${roomListing.noticePeriodUnit.toLowerCase()}`}</strong></div>
                    )}
                  </div>
                </div>
              )}

              {roomListing.furnishings && roomListing.furnishings.length > 0 && (
                <div>
                  <span className="text-[11px] text-slate-400 block mb-1">Furnishing:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {roomListing.furnishings.map((item, i) => (
                      <span
                        key={i}
                        className="bg-white border border-slate-200 text-slate-700 text-[11px] font-medium px-2 py-0.5 rounded-md"
                      >
                        {item.replace(/_/g, ' ')}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* 1. Header Hero Card */}
        <div className="relative rounded-2xl overflow-hidden bg-slate-900 h-64 shadow-md">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={
              profile.photos?.[0]?.photoUrl ||
              'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=800&q=80'
            }
            alt={profile.displayName}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent flex flex-col justify-end p-5">
            <div className="flex items-end justify-between">
              <div>
                <h3 className="text-2xl font-bold text-white">
                  {profile.displayName}, {profile.age}
                </h3>
                <p className="text-sm font-medium text-slate-200 mt-0.5">
                  {profile.occupation} • {profile.collegeOrCompany}
                </p>
                <p className="text-xs font-semibold text-brand-primary-hover mt-1">
                  {locationLabel} • {formatINR(profile.minBudget)} - {formatINR(profile.maxBudget)}/mo
                </p>
              </div>
              <CompatibilityBadge score={compatibility.overallScore} size="lg" />
            </div>
          </div>
        </div>

        {/* 2. Affiliation and Modality Badges */}
        <div className="flex items-center gap-2 flex-wrap">
          <TrustBadge
            type={profile.verificationBadge}
            affiliationName={profile.collegeOrCompany}
          />
          <span className="bg-brand-tint text-brand-tint-text border border-brand-primary/25 px-3 py-1 rounded-full text-xs font-bold">
            {modalityInfo.badge}
          </span>
        </div>

        {/* 3. About Me Bio */}
        {profile.bio && (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
              About Me
            </h4>
            <p className="text-sm text-slate-700 leading-relaxed italic">
              &ldquo;{profile.bio}&rdquo;
            </p>
          </div>
        )}

        {/* 4. 7-Vector Comparative Breakdown Table */}
        <div>
          <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2.5">
            7-Vector Compatibility Breakdown
          </h4>
          <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100 text-xs">
            {vectorRows.map(({ key, name, data }) => {
              const isHigh = data.status === 'HIGH_ALIGNMENT';
              const isDiscussion = data.status === 'DISCUSSION_POINT';

              return (
                <div key={key} className="p-3 bg-white hover:bg-slate-50 flex flex-col gap-1">
                  <div className="flex items-center justify-between font-bold">
                    <span className="text-slate-800">{name}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        isHigh
                          ? 'bg-emerald-100 text-emerald-800'
                          : isDiscussion
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {Math.round(data.affinityScore * 100)}% Harmony
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-slate-600 mt-1">
                    <div>
                      <span className="text-[10px] text-slate-400 block uppercase">Their Habit</span>
                      <span className="font-medium text-slate-900">{data.candidateChoice}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block uppercase">Your Habit</span>
                      <span className="font-medium text-slate-900">{data.userChoice}</span>
                    </div>
                  </div>
                  {data.notes && (
                    <p className="text-[11px] text-slate-500 italic mt-0.5">{data.notes}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
          </>
        )}

        {/* 7. Safety Block & Report */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-100 text-xs">
          {onReport && (
            <button
              type="button"
              onClick={onReport}
              className="text-slate-500 hover:text-rose-600 font-semibold"
            >
              Report Profile
            </button>
          )}
          {onBlock && (
            <button
              type="button"
              onClick={onBlock}
              className="text-slate-500 hover:text-rose-600 font-semibold"
            >
              Block {profile.displayName}
            </button>
          )}
        </div>
      </div>

      {/* Fixed bottom decision bar */}
      <div className="sticky bottom-0 inset-x-0 bg-white/95 backdrop-blur-sm border-t border-slate-200 p-4 flex items-center gap-3">
        {onPass && (
          <Button variant="outline" className="flex-1 text-rose-600 border-rose-200" onClick={onPass}>
            Pass
          </Button>
        )}
        {onLike && (
          <Button variant="primary" className="flex-2" onClick={onLike}>
            Like {profile.displayName}
          </Button>
        )}
      </div>
    </Drawer>
  );
};
