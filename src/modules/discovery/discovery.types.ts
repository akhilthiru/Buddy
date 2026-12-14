import type {
  DiscoveryModality,
  VerificationBadge,
  TrivandrumSuburb,
  GenderType,
  PreferredGenderType,
  MoveInFlexibility,
} from '../matching/matching.types.ts';
import type { ProfilePhotoResponse } from '../users/users.types.ts';
import type { PublicProfileLocation } from '../locations/location.service.ts';

export interface DiscoveryCardLifestyleSummary {
  sleepPattern?: string;
  cleanlinessLevel?: string;
  dietType?: string;
  smokingHabit?: string;
  alcoholHabit?: string;
  householdVibe?: string;
  guestFrequency?: string;
  billsHabit?: string;
  sharingHabit?: string;
  workMode?: string;
}

export interface DiscoveryCardItem {
  userId: string;
  displayName: string;
  age: number;
  gender?: GenderType;
  occupation: string;
  collegeOrCompany?: string;
  bio?: string;
  modality: DiscoveryModality;
  preferredGender?: PreferredGenderType;
  moveInFlexibility?: MoveInFlexibility;
  compatibilityScore: number;
  verificationBadge: VerificationBadge;
  photos: ProfilePhotoResponse[];
  topHighlights: string[];
  location?: PublicProfileLocation;
  distanceKm?: number;
  preferenceMatches?: number;
  totalPreferences?: number;
  preferredSuburbs: TrivandrumSuburb[];
  interests?: string[];
  prompts?: Array<{ question: string; answer: string }>;
  lifestyle?: DiscoveryCardLifestyleSummary;
  budgetRange: {
    min: number;
    max: number;
  };
  hasRoom?: boolean;
  roomListing?: {
    id: string;
    roomAvailable?: boolean;
    propertyType?: 'FLAT' | 'APARTMENT' | 'INDEPENDENT_HOUSE';
    configuration?: '1_RK' | 'STUDIO' | '1_BHK' | '2_BHK' | '3_BHK' | '4_BHK_PLUS';
    locationLocality?: string;
    locationCity?: string;
    bathroomType?: string;
    monthlyRent: number;
    securityDeposit?: number;
    maintenanceCharges?: number;
    utilityBilling?: 'INCLUDED' | 'SHARED' | 'SEPARATE';
    availableFrom: string;
    minimumStayMonths?: number;
    locationSuburb: string;
    furnishings?: string[];
    parking?: 'NONE' | 'BIKE' | 'CAR' | 'BOTH';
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
    photos?: Array<{ id: string; photoUrl: string; orderIndex: number }>;
  };
}

export interface SwipeRequest {
  candidateUserId: string;
  action: 'LIKE' | 'PASS' | 'SUPERLIKE';
  clientMutationId: string;
}

export interface SwipeResponse {
  isMutualMatch: boolean;
  matchId?: string;
  conversationId?: string;
}

export interface RewindResponse {
  success: boolean;
  rewoundCandidateId: string;
  remainingRewinds: number;
}
