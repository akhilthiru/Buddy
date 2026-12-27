import type { TrivandrumSuburb } from '../matching/matching.types.ts';

export type RoomParkingType = 'NONE' | 'BIKE' | 'CAR' | 'BOTH';
export type RoomPropertyType = 'FLAT' | 'APARTMENT' | 'INDEPENDENT_HOUSE';
export type RoomConfigurationType = '1_RK' | 'STUDIO' | '1_BHK' | '2_BHK' | '3_BHK' | '4_BHK_PLUS';
export type RoomUtilityBillingType = 'INCLUDED' | 'SHARED' | 'SEPARATE';
export type RoomEntryTimeType = 'NONE' | 'CURFEW';
export type RoomVisitorsPolicyType = 'YES' | 'NO' | 'DAY_ONLY';
export type RoomSubstancePolicyType = 'ALLOWED' | 'NOT_ALLOWED';
export type RoomNoticePeriodUnitType = 'DAYS' | 'MONTHS';

export interface CreateRoomListingRequest {
  roomAvailable?: boolean;
  propertyType?: RoomPropertyType;
  configuration?: RoomConfigurationType;
  locationLocality?: string;
  locationCity?: string;
  sharingCount?: number;
  bathroomType?: 'ATTACHED_PRIVATE' | 'SHARED';
  monthlyRent: number;
  securityDeposit: number;
  maintenanceCharges?: number;
  utilityBilling?: RoomUtilityBillingType;
  availableFrom: string; // YYYY-MM-DD
  minimumStayMonths?: number;
  locationSuburb?: TrivandrumSuburb;
  amenities?: string[];
  furnishings?: string[];
  parking?: RoomParkingType;
  maxOccupants?: number;
  bedsAvailable?: number;
  petsAllowed?: boolean;
  entryTimeType?: RoomEntryTimeType;
  entryCurfewTime?: string;
  visitorsPolicy?: RoomVisitorsPolicyType;
  substancePolicy?: RoomSubstancePolicyType;
  cookingAllowed?: boolean;
  noticePeriodValue?: number;
  noticePeriodUnit?: RoomNoticePeriodUnitType;
  photos?: RoomPhotoItem[];
}

export interface RoomPhotoItem {
  id: string;
  photoUrl: string;
  orderIndex: number;
}

export interface RoomListingResponse {
  id: string;
  userId: string;
  roomAvailable?: boolean;
  propertyType?: RoomPropertyType;
  configuration?: RoomConfigurationType;
  locationLocality?: string;
  locationCity?: string;
  sharingCount?: number;
  bathroomType?: 'ATTACHED_PRIVATE' | 'SHARED';
  monthlyRent: number;
  securityDeposit: number;
  maintenanceCharges?: number;
  utilityBilling?: RoomUtilityBillingType;
  availableFrom: string;
  minimumStayMonths?: number;
  locationSuburb: TrivandrumSuburb;
  amenities: string[];
  furnishings: string[];
  parking?: RoomParkingType;
  maxOccupants?: number;
  bedsAvailable?: number;
  petsAllowed?: boolean;
  entryTimeType?: RoomEntryTimeType;
  entryCurfewTime?: string;
  visitorsPolicy?: RoomVisitorsPolicyType;
  substancePolicy?: RoomSubstancePolicyType;
  cookingAllowed?: boolean;
  noticePeriodValue?: number;
  noticePeriodUnit?: RoomNoticePeriodUnitType;
  photos: RoomPhotoItem[];
  createdAt: string;
  updatedAt: string;
}
