import crypto from 'node:crypto';
import { db, type DbRoomListing } from '../../database/in-memory-db.ts';
import {
  BadRequestError,
  NotFoundError,
  ForbiddenError,
} from '../../common/errors/problem-details.ts';
import { roomPhotoStorage, LocalPhotoStorageService } from '../storage/photo-storage.service.ts';
import { isRoomLive } from '../../lib/profile-progress.ts';
import type {
  CreateRoomListingRequest,
  RoomConfigurationType,
  RoomEntryTimeType,
  RoomListingResponse,
  RoomNoticePeriodUnitType,
  RoomParkingType,
  RoomPhotoItem,
  RoomPropertyType,
  RoomSubstancePolicyType,
  RoomUtilityBillingType,
  RoomVisitorsPolicyType,
} from './listings.types.ts';

const VALID_PARKING_TYPES = new Set<RoomParkingType>(['NONE', 'BIKE', 'CAR', 'BOTH']);
const VALID_PROPERTY_TYPES = new Set<RoomPropertyType>(['FLAT', 'APARTMENT', 'INDEPENDENT_HOUSE']);
const VALID_CONFIGURATIONS = new Set<RoomConfigurationType>([
  '1_RK',
  'STUDIO',
  '1_BHK',
  '2_BHK',
  '3_BHK',
  '4_BHK_PLUS',
]);
const VALID_UTILITY_BILLING = new Set<RoomUtilityBillingType>(['INCLUDED', 'SHARED', 'SEPARATE']);
const VALID_ENTRY_TIME_TYPES = new Set<RoomEntryTimeType>(['NONE', 'CURFEW']);
const VALID_VISITORS_POLICIES = new Set<RoomVisitorsPolicyType>(['YES', 'NO', 'DAY_ONLY']);
const VALID_SUBSTANCE_POLICIES = new Set<RoomSubstancePolicyType>(['ALLOWED', 'NOT_ALLOWED']);
const VALID_NOTICE_UNITS = new Set<RoomNoticePeriodUnitType>(['DAYS', 'MONTHS']);

export class ListingsService {
  static toResponse(listing: DbRoomListing): RoomListingResponse {
    return {
      id: listing.id,
      userId: listing.userId,
      roomAvailable: Boolean(listing.roomAvailable),
      propertyType: listing.propertyType,
      configuration: listing.configuration,
      locationLocality: listing.locationLocality,
      locationCity: listing.locationCity,
      sharingCount: listing.sharingCount,
      bathroomType: listing.bathroomType,
      monthlyRent: listing.monthlyRent,
      securityDeposit: listing.securityDeposit,
      maintenanceCharges: listing.maintenanceCharges,
      utilityBilling: listing.utilityBilling,
      availableFrom: listing.availableFrom,
      minimumStayMonths: listing.minimumStayMonths,
      locationSuburb: listing.locationSuburb,
      amenities: listing.amenities || [],
      furnishings: listing.furnishings || [],
      parking: listing.parking,
      maxOccupants: listing.maxOccupants,
      bedsAvailable: listing.bedsAvailable,
      petsAllowed: listing.petsAllowed,
      entryTimeType: listing.entryTimeType,
      entryCurfewTime: listing.entryCurfewTime,
      visitorsPolicy: listing.visitorsPolicy,
      substancePolicy: listing.substancePolicy,
      cookingAllowed: listing.cookingAllowed,
      noticePeriodValue: listing.noticePeriodValue,
      noticePeriodUnit: listing.noticePeriodUnit,
      photos: [...(listing.photos || [])].sort((a, b) => a.orderIndex - b.orderIndex),
      createdAt: listing.createdAt.toISOString(),
      updatedAt: listing.updatedAt.toISOString(),
    };
  }

  static getOptionalListing(userId: string): RoomListingResponse | null {
    const listing = db.roomListings.get(userId);
    return listing ? this.toResponse(listing) : null;
  }

  static getListing(userId: string): RoomListingResponse {
    const listing = db.roomListings.get(userId);
    if (!listing) {
      throw new NotFoundError('No room listing found for this user');
    }
    return this.toResponse(listing);
  }

  static getListingById(listingId: string): RoomListingResponse {
    const listing = Array.from(db.roomListings.values()).find((l) => l.id === listingId);
    if (!listing) {
      throw new NotFoundError('Room listing not found');
    }
    return this.toResponse(listing);
  }

  static getListingByIdForViewer(listingId: string, viewerUserId?: string): RoomListingResponse {
    const listing = Array.from(db.roomListings.values()).find((l) => l.id === listingId);
    if (!listing) {
      throw new NotFoundError('Room listing not found');
    }
    if (viewerUserId !== listing.userId && !isRoomLive(listing)) {
      throw new ForbiddenError('Room details are unavailable because this room is not live');
    }
    return this.toResponse(listing);
  }

  static isListingLive(listing: DbRoomListing | RoomListingResponse | null | undefined): boolean {
    return isRoomLive(listing);
  }

  static createOrUpdateListing(
    userId: string,
    req: CreateRoomListingRequest
  ): RoomListingResponse {
    const profile = db.userProfiles.get(userId);
    if (!profile) {
      throw new BadRequestError('User profile required before creating a room listing');
    }

    if (profile.modality !== 'MODALITY_1' && profile.modality !== 'MODALITY_3') {
      throw new ForbiddenError(
        'Room listings can only be created by users in Modality 1 (Has room) or Modality 3 (Relocating)'
      );
    }

    return this.upsertListing(userId, req);
  }

  private static validateBuildingAndOccupancy(
    req: Partial<CreateRoomListingRequest>,
    existing?: DbRoomListing
  ): void {
    if (req.roomAvailable !== undefined && typeof req.roomAvailable !== 'boolean') {
      throw new BadRequestError('Room available must be a boolean');
    }

    if (
      req.propertyType !== undefined &&
      req.propertyType !== null &&
      !VALID_PROPERTY_TYPES.has(req.propertyType)
    ) {
      throw new BadRequestError('Property type must be one of FLAT, APARTMENT, INDEPENDENT_HOUSE');
    }

    if (
      req.configuration !== undefined &&
      req.configuration !== null &&
      !VALID_CONFIGURATIONS.has(req.configuration)
    ) {
      throw new BadRequestError(
        'Configuration must be one of 1_RK, STUDIO, 1_BHK, 2_BHK, 3_BHK, 4_BHK_PLUS'
      );
    }

    const effectiveMax =
      req.maxOccupants !== undefined ? Number(req.maxOccupants) : existing?.maxOccupants;
    const effectiveBeds =
      req.bedsAvailable !== undefined ? Number(req.bedsAvailable) : existing?.bedsAvailable;

    if (req.maxOccupants !== undefined) {
      if (
        typeof req.maxOccupants === 'boolean' ||
        req.maxOccupants === null ||
        (req.maxOccupants as unknown) === '' ||
        !Number.isFinite(effectiveMax) ||
        !Number.isInteger(effectiveMax) ||
        (effectiveMax as number) < 2
      ) {
        throw new BadRequestError('Preferred max occupants must be a whole number of at least 2');
      }
    }

    if (req.bedsAvailable !== undefined) {
      if (
        typeof req.bedsAvailable === 'boolean' ||
        req.bedsAvailable === null ||
        (req.bedsAvailable as unknown) === '' ||
        !Number.isFinite(effectiveBeds) ||
        !Number.isInteger(effectiveBeds) ||
        (effectiveBeds as number) < 1
      ) {
        throw new BadRequestError('Beds available must be a whole number of at least 1');
      }
    }

    if (
      effectiveMax !== undefined &&
      effectiveBeds !== undefined &&
      Number.isInteger(effectiveMax) &&
      Number.isInteger(effectiveBeds) &&
      effectiveBeds > effectiveMax
    ) {
      throw new BadRequestError('Beds available cannot exceed preferred max occupants');
    }

    if (
      req.maintenanceCharges !== undefined &&
      (typeof req.maintenanceCharges === 'boolean' ||
        req.maintenanceCharges === null ||
        Number.isNaN(Number(req.maintenanceCharges)) ||
        Number(req.maintenanceCharges) < 0)
    ) {
      throw new BadRequestError('Maintenance charges cannot be negative');
    }

    if (
      req.utilityBilling !== undefined &&
      req.utilityBilling !== null &&
      !VALID_UTILITY_BILLING.has(req.utilityBilling)
    ) {
      throw new BadRequestError('Utility billing must be one of INCLUDED, SHARED, SEPARATE');
    }

    if (req.minimumStayMonths !== undefined) {
      const minStay = Number(req.minimumStayMonths);
      if (
        typeof req.minimumStayMonths === 'boolean' ||
        req.minimumStayMonths === null ||
        (req.minimumStayMonths as unknown) === '' ||
        !Number.isFinite(minStay) ||
        !Number.isInteger(minStay) ||
        minStay < 1
      ) {
        throw new BadRequestError('Minimum stay must be a whole number of at least 1 month');
      }
    }

    if (req.petsAllowed !== undefined && typeof req.petsAllowed !== 'boolean') {
      throw new BadRequestError('Pets allowed must be a boolean');
    }

    if (
      req.entryTimeType !== undefined &&
      req.entryTimeType !== null &&
      !VALID_ENTRY_TIME_TYPES.has(req.entryTimeType)
    ) {
      throw new BadRequestError('Entry time restriction must be NONE or CURFEW');
    }

    const effectiveEntryType = req.entryTimeType !== undefined ? req.entryTimeType : existing?.entryTimeType;
    const effectiveCurfewTime =
      req.entryCurfewTime !== undefined ? req.entryCurfewTime : existing?.entryCurfewTime;
    if (
      effectiveEntryType === 'CURFEW' &&
      (typeof effectiveCurfewTime !== 'string' || effectiveCurfewTime.trim().length === 0)
    ) {
      throw new BadRequestError('Please specify the curfew time when entry time restriction is Curfew');
    }

    if (
      req.visitorsPolicy !== undefined &&
      req.visitorsPolicy !== null &&
      !VALID_VISITORS_POLICIES.has(req.visitorsPolicy)
    ) {
      throw new BadRequestError('Visitors policy must be YES, NO, or DAY_ONLY');
    }

    if (
      req.substancePolicy !== undefined &&
      req.substancePolicy !== null &&
      !VALID_SUBSTANCE_POLICIES.has(req.substancePolicy)
    ) {
      throw new BadRequestError('Smoking/drinking policy must be ALLOWED or NOT_ALLOWED');
    }

    if (req.cookingAllowed !== undefined && typeof req.cookingAllowed !== 'boolean') {
      throw new BadRequestError('Cooking allowed must be a boolean');
    }

    if (req.noticePeriodValue !== undefined) {
      const noticeVal = Number(req.noticePeriodValue);
      if (
        typeof req.noticePeriodValue === 'boolean' ||
        req.noticePeriodValue === null ||
        (req.noticePeriodValue as unknown) === '' ||
        !Number.isFinite(noticeVal) ||
        !Number.isInteger(noticeVal) ||
        noticeVal < 0
      ) {
        throw new BadRequestError('Notice period value must be a non-negative whole number');
      }
    }

    if (
      req.noticePeriodUnit !== undefined &&
      req.noticePeriodUnit !== null &&
      !VALID_NOTICE_UNITS.has(req.noticePeriodUnit)
    ) {
      throw new BadRequestError('Notice period unit must be DAYS or MONTHS');
    }
  }

  /**
   * Saves or partially updates room details from the Profile > Room page.
   * Any authenticated user can maintain their property specifications here.
   * Legacy removed fields (roomType, singleBedPerUser, singleRoomPerUser) are safely ignored.
   */
  static saveProfileRoom(
    userId: string,
    req: Partial<CreateRoomListingRequest>
  ): RoomListingResponse {
    const user = db.users.get(userId);
    if (!user) {
      throw new NotFoundError('User account not found');
    }

    const existing = db.roomListings.get(userId);
    const profile = db.userProfiles.get(userId);

    if (
      req.monthlyRent !== undefined &&
      (Number.isNaN(Number(req.monthlyRent)) || Number(req.monthlyRent) <= 0)
    ) {
      throw new BadRequestError('Monthly rent must be greater than 0');
    }

    if (
      req.securityDeposit !== undefined &&
      (Number.isNaN(Number(req.securityDeposit)) || Number(req.securityDeposit) < 0)
    ) {
      throw new BadRequestError('Security deposit cannot be negative');
    }

    if (req.parking !== undefined && req.parking !== null && !VALID_PARKING_TYPES.has(req.parking)) {
      throw new BadRequestError('Parking must be one of NONE, BIKE, CAR, BOTH');
    }

    this.validateBuildingAndOccupancy(req, existing);

    const now = new Date();
    let listing = existing;

    if (!listing) {
      listing = {
        id: crypto.randomUUID(),
        userId,
        roomAvailable: typeof req.roomAvailable === 'boolean' ? req.roomAvailable : false,
        propertyType: req.propertyType,
        configuration: req.configuration,
        locationLocality: typeof req.locationLocality === 'string' ? req.locationLocality.trim() : undefined,
        locationCity: typeof req.locationCity === 'string' ? req.locationCity.trim() : undefined,
        sharingCount: req.sharingCount,
        bathroomType: req.bathroomType,
        monthlyRent: req.monthlyRent !== undefined ? Number(req.monthlyRent) : 0,
        securityDeposit: req.securityDeposit !== undefined ? Number(req.securityDeposit) : 0,
        maintenanceCharges: req.maintenanceCharges !== undefined ? Number(req.maintenanceCharges) : undefined,
        utilityBilling: req.utilityBilling,
        availableFrom: req.availableFrom || '',
        minimumStayMonths: req.minimumStayMonths !== undefined ? Number(req.minimumStayMonths) : undefined,
        locationSuburb: req.locationSuburb || profile?.preferredSuburbs?.[0] || 'KAZHAKKOOTTAM',
        amenities: req.amenities || [],
        furnishings: Array.isArray(req.furnishings) ? req.furnishings : [],
        parking: req.parking,
        maxOccupants: req.maxOccupants !== undefined ? Number(req.maxOccupants) : undefined,
        bedsAvailable: req.bedsAvailable !== undefined ? Number(req.bedsAvailable) : undefined,
        petsAllowed: req.petsAllowed,
        entryTimeType: req.entryTimeType,
        entryCurfewTime:
          req.entryTimeType === 'NONE'
            ? undefined
            : typeof req.entryCurfewTime === 'string'
            ? req.entryCurfewTime.trim()
            : undefined,
        visitorsPolicy: req.visitorsPolicy,
        substancePolicy: req.substancePolicy,
        cookingAllowed: req.cookingAllowed,
        noticePeriodValue: req.noticePeriodValue !== undefined ? Number(req.noticePeriodValue) : undefined,
        noticePeriodUnit: req.noticePeriodUnit,
        photos: Array.isArray(req.photos)
          ? req.photos.map((p, idx) => ({ id: p.id || crypto.randomUUID(), photoUrl: p.photoUrl, orderIndex: idx }))
          : [],
        createdAt: now,
        updatedAt: now,
      };
      db.roomListings.set(userId, listing);
    } else {
      if (req.roomAvailable !== undefined) listing.roomAvailable = req.roomAvailable;
      if (req.propertyType !== undefined) listing.propertyType = req.propertyType;
      if (req.configuration !== undefined) listing.configuration = req.configuration;
      if (req.locationLocality !== undefined) listing.locationLocality = String(req.locationLocality).trim();
      if (req.locationCity !== undefined) listing.locationCity = String(req.locationCity).trim();
      if (req.sharingCount !== undefined) listing.sharingCount = req.sharingCount;
      if (req.bathroomType !== undefined) listing.bathroomType = req.bathroomType;
      if (req.monthlyRent !== undefined) listing.monthlyRent = Number(req.monthlyRent);
      if (req.securityDeposit !== undefined) listing.securityDeposit = Number(req.securityDeposit);
      if (req.maintenanceCharges !== undefined) listing.maintenanceCharges = Number(req.maintenanceCharges);
      if (req.utilityBilling !== undefined) listing.utilityBilling = req.utilityBilling;
      if (req.availableFrom !== undefined) listing.availableFrom = req.availableFrom;
      if (req.minimumStayMonths !== undefined) listing.minimumStayMonths = Number(req.minimumStayMonths);
      if (req.locationSuburb !== undefined) listing.locationSuburb = req.locationSuburb;
      if (req.amenities !== undefined) listing.amenities = req.amenities;
      if (req.furnishings !== undefined) listing.furnishings = req.furnishings;
      if (req.parking !== undefined) listing.parking = req.parking;
      if (req.maxOccupants !== undefined) listing.maxOccupants = Number(req.maxOccupants);
      if (req.bedsAvailable !== undefined) listing.bedsAvailable = Number(req.bedsAvailable);
      if (req.petsAllowed !== undefined) listing.petsAllowed = req.petsAllowed;
      if (req.entryTimeType !== undefined) {
        listing.entryTimeType = req.entryTimeType;
        if (req.entryTimeType === 'NONE') listing.entryCurfewTime = undefined;
      }
      if (req.entryCurfewTime !== undefined && listing.entryTimeType !== 'NONE') {
        listing.entryCurfewTime = String(req.entryCurfewTime).trim();
      }
      if (req.visitorsPolicy !== undefined) listing.visitorsPolicy = req.visitorsPolicy;
      if (req.substancePolicy !== undefined) listing.substancePolicy = req.substancePolicy;
      if (req.cookingAllowed !== undefined) listing.cookingAllowed = req.cookingAllowed;
      if (req.noticePeriodValue !== undefined) listing.noticePeriodValue = Number(req.noticePeriodValue);
      if (req.noticePeriodUnit !== undefined) listing.noticePeriodUnit = req.noticePeriodUnit;
      if (req.photos !== undefined) {
        listing.photos = req.photos.map((p, idx) => ({
          id: p.id || crypto.randomUUID(),
          photoUrl: p.photoUrl,
          orderIndex: idx,
        }));
      }
      listing.updatedAt = now;
    }

    return this.toResponse(listing);
  }

  private static upsertListing(
    userId: string,
    req: CreateRoomListingRequest
  ): RoomListingResponse {
    const profile = db.userProfiles.get(userId);

    if (req.monthlyRent <= 0) {
      throw new BadRequestError('Monthly rent must be greater than 0');
    }

    if (req.securityDeposit < 0) {
      throw new BadRequestError('Security deposit cannot be negative');
    }

    const existing = db.roomListings.get(userId);
    this.validateBuildingAndOccupancy(req, existing);

    const now = new Date();
    let listing = existing;

    if (!listing) {
      listing = {
        id: crypto.randomUUID(),
        userId,
        roomAvailable: typeof req.roomAvailable === 'boolean' ? req.roomAvailable : false,
        propertyType: req.propertyType,
        configuration: req.configuration,
        locationLocality: typeof req.locationLocality === 'string' ? req.locationLocality.trim() : undefined,
        locationCity: typeof req.locationCity === 'string' ? req.locationCity.trim() : undefined,
        sharingCount: req.sharingCount,
        bathroomType: req.bathroomType || 'ATTACHED_PRIVATE',
        monthlyRent: req.monthlyRent,
        securityDeposit: req.securityDeposit,
        availableFrom: req.availableFrom,
        locationSuburb: req.locationSuburb || profile?.preferredSuburbs?.[0] || 'KAZHAKKOOTTAM',
        amenities: req.amenities || [],
        furnishings: req.furnishings || [],
        parking: req.parking,
        maxOccupants: req.maxOccupants,
        bedsAvailable: req.bedsAvailable,
        photos: [],
        createdAt: now,
        updatedAt: now,
      };
      db.roomListings.set(userId, listing);
    } else {
      if (req.roomAvailable !== undefined) listing.roomAvailable = req.roomAvailable;
      if (req.propertyType !== undefined) listing.propertyType = req.propertyType;
      if (req.configuration !== undefined) listing.configuration = req.configuration;
      if (req.locationLocality !== undefined) listing.locationLocality = String(req.locationLocality).trim();
      if (req.locationCity !== undefined) listing.locationCity = String(req.locationCity).trim();
      listing.sharingCount = req.sharingCount;
      if (req.bathroomType) listing.bathroomType = req.bathroomType;
      listing.monthlyRent = req.monthlyRent;
      listing.securityDeposit = req.securityDeposit;
      listing.availableFrom = req.availableFrom;
      if (req.locationSuburb) listing.locationSuburb = req.locationSuburb;
      listing.amenities = req.amenities || [];
      if (req.furnishings !== undefined) listing.furnishings = req.furnishings;
      if (req.parking !== undefined) listing.parking = req.parking;
      if (req.maxOccupants !== undefined) listing.maxOccupants = req.maxOccupants;
      if (req.bedsAvailable !== undefined) listing.bedsAvailable = req.bedsAvailable;
      listing.updatedAt = now;
    }

    return this.toResponse(listing);
  }

  static async deleteListing(userId: string): Promise<void> {
    const listing = db.roomListings.get(userId);
    if (!listing) {
      throw new NotFoundError('No room listing found to delete');
    }
    for (const ph of listing.photos || []) {
      await roomPhotoStorage.deletePhoto(ph.photoUrl);
    }
    db.roomListings.delete(userId);
  }

  static addPhoto(userId: string, photoUrl: string, orderIndex: number): RoomPhotoItem {
    const listing = db.roomListings.get(userId);
    if (!listing) {
      throw new NotFoundError('Please create a room listing before uploading photos');
    }

    if (listing.photos.length >= 8) {
      throw new BadRequestError('Maximum 8 room photos allowed per listing');
    }

    const photo: RoomPhotoItem = {
      id: crypto.randomUUID(),
      photoUrl,
      orderIndex: Number.isFinite(orderIndex) ? orderIndex : listing.photos.length,
    };

    listing.photos.push(photo);
    listing.photos.sort((a, b) => a.orderIndex - b.orderIndex);
    listing.photos.forEach((p, idx) => (p.orderIndex = idx));
    listing.updatedAt = new Date();
    return photo;
  }

  static async uploadPhoto(
    userId: string,
    payload: { dataUrl?: string; base64Data?: string; mimeType?: string; filename?: string }
  ): Promise<{ photo: RoomPhotoItem; room: RoomListingResponse }> {
    let buffer: Buffer;
    let mimeType: string;

    if (payload.dataUrl) {
      const parsed = LocalPhotoStorageService.parseDataUrl(payload.dataUrl);
      buffer = parsed.buffer;
      mimeType = parsed.mimeType;
    } else if (payload.base64Data && payload.mimeType) {
      buffer = Buffer.from(payload.base64Data, 'base64');
      mimeType = payload.mimeType;
    } else {
      throw new BadRequestError('Photo upload requires dataUrl or base64Data with mimeType');
    }

    let listing = db.roomListings.get(userId);
    if (!listing) {
      const profile = db.userProfiles.get(userId);
      const now = new Date();
      listing = {
        id: crypto.randomUUID(),
        userId,
        monthlyRent: 0,
        securityDeposit: 0,
        availableFrom: '',
        locationSuburb: profile?.preferredSuburbs?.[0] || 'KAZHAKKOOTTAM',
        amenities: [],
        furnishings: [],
        photos: [],
        createdAt: now,
        updatedAt: now,
      };
      db.roomListings.set(userId, listing);
    }

    if (listing.photos.length >= 8) {
      throw new BadRequestError('Maximum 8 room photos allowed');
    }

    const stored = await roomPhotoStorage.savePhoto({
      userId,
      buffer,
      mimeType,
      originalName: payload.filename,
    });

    const photo: RoomPhotoItem = {
      id: stored.id,
      photoUrl: stored.url,
      orderIndex: listing.photos.length,
    };

    listing.photos.push(photo);
    listing.updatedAt = new Date();

    return { photo, room: this.toResponse(listing) };
  }

  static async deletePhoto(userId: string, photoId: string): Promise<RoomListingResponse> {
    const listing = db.roomListings.get(userId);
    if (!listing) {
      throw new NotFoundError('No room listing found');
    }

    const idx = listing.photos.findIndex((p) => p.id === photoId);
    if (idx === -1) {
      throw new NotFoundError('Room photo not found');
    }

    const [removed] = listing.photos.splice(idx, 1);
    await roomPhotoStorage.deletePhoto(removed.photoUrl);
    listing.photos.forEach((p, i) => (p.orderIndex = i));
    listing.updatedAt = new Date();

    return this.toResponse(listing);
  }

  static reorderPhotos(userId: string, photoIds: string[]): RoomListingResponse {
    const listing = db.roomListings.get(userId);
    if (!listing) {
      throw new NotFoundError('No room listing found');
    }

    if (!Array.isArray(photoIds) || photoIds.length === 0) {
      throw new BadRequestError('photoIds array is required');
    }

    const byId = new Map(listing.photos.map((p) => [p.id, p]));
    const reordered: RoomPhotoItem[] = [];
    for (const id of photoIds) {
      const item = byId.get(id);
      if (item) {
        reordered.push(item);
        byId.delete(id);
      }
    }
    for (const remaining of byId.values()) {
      reordered.push(remaining);
    }

    reordered.forEach((p, i) => (p.orderIndex = i));
    listing.photos = reordered;
    listing.updatedAt = new Date();

    return this.toResponse(listing);
  }
}
