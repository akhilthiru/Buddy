import { env } from '../../config/env.ts';
import { RateLimitError } from '../../common/errors/problem-details.ts';

export interface ProfileLocationRecord {
  displayName: string;
  area: string;
  city: string;
  latitude?: number | null;
  longitude?: number | null;
  provider?: string;
  providerPlaceId?: string;
  needsReselect: boolean;
}

export interface PublicProfileLocation {
  displayName: string;
  area: string;
  city: string;
}

export interface LocationAutocompleteSuggestion {
  displayName: string;
  area: string;
  city: string;
  latitude: number;
  longitude: number;
  provider: string;
  providerPlaceId: string;
  suburbCode?: string;
}

export interface BoundingBox {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

/**
 * Built-in curated locality catalog spanning launch cities across India
 * (Trivandrum, Kochi, Kozhikode, Bengaluru, Chennai, Hyderabad, Pune, Mumbai, Delhi NCR).
 * Used for offline fallback, deterministic tests, and instant local suggestions.
 */
export const CURATED_INDIA_LOCATIONS: LocationAutocompleteSuggestion[] = [
  // Thiruvananthapuram
  { displayName: 'Kazhakkoottam, Thiruvananthapuram', area: 'Kazhakkoottam', city: 'Thiruvananthapuram', latitude: 8.5686, longitude: 76.8731, provider: 'curated', providerPlaceId: 'curated-tvm-kazhakkoottam', suburbCode: 'KAZHAKKOOTTAM' },
  { displayName: 'Technopark, Thiruvananthapuram', area: 'Technopark', city: 'Thiruvananthapuram', latitude: 8.5566, longitude: 76.8820, provider: 'curated', providerPlaceId: 'curated-tvm-technopark', suburbCode: 'KAZHAKKOOTTAM' },
  { displayName: 'Kariavattom, Thiruvananthapuram', area: 'Kariavattom', city: 'Thiruvananthapuram', latitude: 8.5583, longitude: 76.8833, provider: 'curated', providerPlaceId: 'curated-tvm-kariavattom', suburbCode: 'KARIAVATTOM' },
  { displayName: 'Kerala University Campus, Thiruvananthapuram', area: 'Kerala University Campus', city: 'Thiruvananthapuram', latitude: 8.5574, longitude: 76.8845, provider: 'curated', providerPlaceId: 'curated-tvm-ku', suburbCode: 'KARIAVATTOM' },
  { displayName: 'Pangappara, Thiruvananthapuram', area: 'Pangappara', city: 'Thiruvananthapuram', latitude: 8.5512, longitude: 76.8920, provider: 'curated', providerPlaceId: 'curated-tvm-pangappara', suburbCode: 'KARIAVATTOM' },
  { displayName: 'Sreekaryam, Thiruvananthapuram', area: 'Sreekaryam', city: 'Thiruvananthapuram', latitude: 8.5489, longitude: 76.9161, provider: 'curated', providerPlaceId: 'curated-tvm-sreekaryam', suburbCode: 'SREEKARYAM' },
  { displayName: 'CET Campus, Sreekaryam, Thiruvananthapuram', area: 'CET Campus', city: 'Thiruvananthapuram', latitude: 8.5444, longitude: 76.9063, provider: 'curated', providerPlaceId: 'curated-tvm-cet', suburbCode: 'SREEKARYAM' },
  { displayName: 'Kulathoor, Thiruvananthapuram', area: 'Kulathoor', city: 'Thiruvananthapuram', latitude: 8.5471, longitude: 76.8627, provider: 'curated', providerPlaceId: 'curated-tvm-kulathoor', suburbCode: 'KAZHAKKOOTTAM' },
  { displayName: 'Akkulam, Thiruvananthapuram', area: 'Akkulam', city: 'Thiruvananthapuram', latitude: 8.5262, longitude: 76.8973, provider: 'curated', providerPlaceId: 'curated-tvm-akkulam', suburbCode: 'ULLOOR' },
  { displayName: 'Ulloor, Thiruvananthapuram', area: 'Ulloor', city: 'Thiruvananthapuram', latitude: 8.5284, longitude: 76.9272, provider: 'curated', providerPlaceId: 'curated-tvm-ulloor', suburbCode: 'ULLOOR' },
  { displayName: 'Medical College, Thiruvananthapuram', area: 'Medical College', city: 'Thiruvananthapuram', latitude: 8.5222, longitude: 76.9281, provider: 'curated', providerPlaceId: 'curated-tvm-medcollege', suburbCode: 'ULLOOR' },
  { displayName: 'Pattom, Thiruvananthapuram', area: 'Pattom', city: 'Thiruvananthapuram', latitude: 8.5204, longitude: 76.9406, provider: 'curated', providerPlaceId: 'curated-tvm-pattom', suburbCode: 'PATTOM' },
  { displayName: 'Palayam, Thiruvananthapuram', area: 'Palayam', city: 'Thiruvananthapuram', latitude: 8.5029, longitude: 76.9529, provider: 'curated', providerPlaceId: 'curated-tvm-palayam', suburbCode: 'PATTOM' },
  { displayName: 'Kowdiar, Thiruvananthapuram', area: 'Kowdiar', city: 'Thiruvananthapuram', latitude: 8.5244, longitude: 76.9602, provider: 'curated', providerPlaceId: 'curated-tvm-kowdiar', suburbCode: 'KOWDIAR' },
  { displayName: 'Vellayambalam, Thiruvananthapuram', area: 'Vellayambalam', city: 'Thiruvananthapuram', latitude: 8.5135, longitude: 76.9582, provider: 'curated', providerPlaceId: 'curated-tvm-vellayambalam', suburbCode: 'VELLAYAMBALAM' },
  { displayName: 'Sasthamangalam, Thiruvananthapuram', area: 'Sasthamangalam', city: 'Thiruvananthapuram', latitude: 8.5117, longitude: 76.9742, provider: 'curated', providerPlaceId: 'curated-tvm-sasthamangalam', suburbCode: 'KOWDIAR' },
  { displayName: 'Peroorkada, Thiruvananthapuram', area: 'Peroorkada', city: 'Thiruvananthapuram', latitude: 8.5367, longitude: 76.9687, provider: 'curated', providerPlaceId: 'curated-tvm-peroorkada', suburbCode: 'KOWDIAR' },
  { displayName: 'Vazhuthacaud, Thiruvananthapuram', area: 'Vazhuthacaud', city: 'Thiruvananthapuram', latitude: 8.4988, longitude: 76.9610, provider: 'curated', providerPlaceId: 'curated-tvm-vazhuthacaud', suburbCode: 'VELLAYAMBALAM' },
  { displayName: 'Thampanoor, Thiruvananthapuram', area: 'Thampanoor', city: 'Thiruvananthapuram', latitude: 8.4901, longitude: 76.9528, provider: 'curated', providerPlaceId: 'curated-tvm-thampanoor', suburbCode: 'MANACAUD' },
  { displayName: 'Manacaud, Thiruvananthapuram', area: 'Manacaud', city: 'Thiruvananthapuram', latitude: 8.4735, longitude: 76.9535, provider: 'curated', providerPlaceId: 'curated-tvm-manacaud', suburbCode: 'MANACAUD' },
  { displayName: 'Poojappura, Thiruvananthapuram', area: 'Poojappura', city: 'Thiruvananthapuram', latitude: 8.4930, longitude: 76.9740, provider: 'curated', providerPlaceId: 'curated-tvm-poojappura', suburbCode: 'MANACAUD' },

  // Kochi
  { displayName: 'Kakkanad, Kochi', area: 'Kakkanad', city: 'Kochi', latitude: 10.0159, longitude: 76.3419, provider: 'curated', providerPlaceId: 'curated-cok-kakkanad' },
  { displayName: 'Infopark, Kakkanad, Kochi', area: 'Infopark', city: 'Kochi', latitude: 10.0102, longitude: 76.3612, provider: 'curated', providerPlaceId: 'curated-cok-infopark' },
  { displayName: 'Edappally, Kochi', area: 'Edappally', city: 'Kochi', latitude: 10.0261, longitude: 76.3125, provider: 'curated', providerPlaceId: 'curated-cok-edappally' },
  { displayName: 'Kaloor, Kochi', area: 'Kaloor', city: 'Kochi', latitude: 9.9949, longitude: 76.2921, provider: 'curated', providerPlaceId: 'curated-cok-kaloor' },
  { displayName: 'Vyttila, Kochi', area: 'Vyttila', city: 'Kochi', latitude: 9.9675, longitude: 76.3183, provider: 'curated', providerPlaceId: 'curated-cok-vyttila' },
  { displayName: 'Aluva, Kochi', area: 'Aluva', city: 'Kochi', latitude: 10.1004, longitude: 76.3570, provider: 'curated', providerPlaceId: 'curated-cok-aluva' },
  { displayName: 'Kalamassery, Kochi', area: 'Kalamassery', city: 'Kochi', latitude: 10.0553, longitude: 76.3220, provider: 'curated', providerPlaceId: 'curated-cok-kalamassery' },
  { displayName: 'Fort Kochi, Kochi', area: 'Fort Kochi', city: 'Kochi', latitude: 9.9658, longitude: 76.2421, provider: 'curated', providerPlaceId: 'curated-cok-fortkochi' },

  // Kozhikode
  { displayName: 'Cyberpark, Kozhikode', area: 'Cyberpark', city: 'Kozhikode', latitude: 11.2449, longitude: 75.8336, provider: 'curated', providerPlaceId: 'curated-ccj-cyberpark' },
  { displayName: 'Mavoor Road, Kozhikode', area: 'Mavoor Road', city: 'Kozhikode', latitude: 11.2588, longitude: 75.7804, provider: 'curated', providerPlaceId: 'curated-ccj-mavoor' },
  { displayName: 'Thondayad, Kozhikode', area: 'Thondayad', city: 'Kozhikode', latitude: 11.2626, longitude: 75.8159, provider: 'curated', providerPlaceId: 'curated-ccj-thondayad' },
  { displayName: 'NIT Calicut, Kattangal, Kozhikode', area: 'Kattangal', city: 'Kozhikode', latitude: 11.3216, longitude: 75.9336, provider: 'curated', providerPlaceId: 'curated-ccj-kattangal' },
  { displayName: 'Kozhikode Beach, Kozhikode', area: 'Kozhikode Beach', city: 'Kozhikode', latitude: 11.2602, longitude: 75.7685, provider: 'curated', providerPlaceId: 'curated-ccj-beach' },

  // Bengaluru
  { displayName: 'Koramangala, Bengaluru', area: 'Koramangala', city: 'Bengaluru', latitude: 12.9352, longitude: 77.6245, provider: 'curated', providerPlaceId: 'curated-blr-koramangala' },
  { displayName: 'Indiranagar, Bengaluru', area: 'Indiranagar', city: 'Bengaluru', latitude: 12.9784, longitude: 77.6408, provider: 'curated', providerPlaceId: 'curated-blr-indiranagar' },
  { displayName: 'HSR Layout, Bengaluru', area: 'HSR Layout', city: 'Bengaluru', latitude: 12.9116, longitude: 77.6389, provider: 'curated', providerPlaceId: 'curated-blr-hsr' },
  { displayName: 'Whitefield, Bengaluru', area: 'Whitefield', city: 'Bengaluru', latitude: 12.9698, longitude: 77.7500, provider: 'curated', providerPlaceId: 'curated-blr-whitefield' },
  { displayName: 'Electronic City, Bengaluru', area: 'Electronic City', city: 'Bengaluru', latitude: 12.8452, longitude: 77.6602, provider: 'curated', providerPlaceId: 'curated-blr-ecity' },
  { displayName: 'Bellandur, Bengaluru', area: 'Bellandur', city: 'Bengaluru', latitude: 12.9255, longitude: 77.6761, provider: 'curated', providerPlaceId: 'curated-blr-bellandur' },
  { displayName: 'Marathahalli, Bengaluru', area: 'Marathahalli', city: 'Bengaluru', latitude: 12.9592, longitude: 77.6974, provider: 'curated', providerPlaceId: 'curated-blr-marathahalli' },
  { displayName: 'Jayanagar, Bengaluru', area: 'Jayanagar', city: 'Bengaluru', latitude: 12.9250, longitude: 77.5938, provider: 'curated', providerPlaceId: 'curated-blr-jayanagar' },

  // Chennai
  { displayName: 'Sholinganallur, OMR, Chennai', area: 'Sholinganallur', city: 'Chennai', latitude: 12.9010, longitude: 80.2279, provider: 'curated', providerPlaceId: 'curated-maa-sholinganallur' },
  { displayName: 'Velachery, Chennai', area: 'Velachery', city: 'Chennai', latitude: 12.9815, longitude: 80.2180, provider: 'curated', providerPlaceId: 'curated-maa-velachery' },
  { displayName: 'Adyar, Chennai', area: 'Adyar', city: 'Chennai', latitude: 13.0012, longitude: 80.2565, provider: 'curated', providerPlaceId: 'curated-maa-adyar' },
  { displayName: 'Anna Nagar, Chennai', area: 'Anna Nagar', city: 'Chennai', latitude: 13.0850, longitude: 80.2101, provider: 'curated', providerPlaceId: 'curated-maa-annanagar' },
  { displayName: 'Guindy, Chennai', area: 'Guindy', city: 'Chennai', latitude: 13.0067, longitude: 80.2206, provider: 'curated', providerPlaceId: 'curated-maa-guindy' },
  { displayName: 'T. Nagar, Chennai', area: 'T. Nagar', city: 'Chennai', latitude: 13.0418, longitude: 80.2341, provider: 'curated', providerPlaceId: 'curated-maa-tnagar' },

  // Other Major Indian Cities
  { displayName: 'HITEC City, Hyderabad', area: 'HITEC City', city: 'Hyderabad', latitude: 17.4435, longitude: 78.3772, provider: 'curated', providerPlaceId: 'curated-hyd-hitec' },
  { displayName: 'Gachibowli, Hyderabad', area: 'Gachibowli', city: 'Hyderabad', latitude: 17.4401, longitude: 78.3489, provider: 'curated', providerPlaceId: 'curated-hyd-gachibowli' },
  { displayName: 'Hinjewadi, Pune', area: 'Hinjewadi', city: 'Pune', latitude: 18.5913, longitude: 73.7389, provider: 'curated', providerPlaceId: 'curated-pnq-hinjewadi' },
  { displayName: 'Koregaon Park, Pune', area: 'Koregaon Park', city: 'Pune', latitude: 18.5362, longitude: 73.8940, provider: 'curated', providerPlaceId: 'curated-pnq-kp' },
  { displayName: 'Powai, Mumbai', area: 'Powai', city: 'Mumbai', latitude: 19.1176, longitude: 72.9060, provider: 'curated', providerPlaceId: 'curated-bom-powai' },
  { displayName: 'Andheri West, Mumbai', area: 'Andheri West', city: 'Mumbai', latitude: 19.1364, longitude: 72.8296, provider: 'curated', providerPlaceId: 'curated-bom-andheri' },
  { displayName: 'Cyber City, Gurugram', area: 'Cyber City', city: 'Gurugram', latitude: 28.4950, longitude: 77.0895, provider: 'curated', providerPlaceId: 'curated-del-cybercity' },
  { displayName: 'Hauz Khas, New Delhi', area: 'Hauz Khas', city: 'New Delhi', latitude: 28.5494, longitude: 77.2001, provider: 'curated', providerPlaceId: 'curated-del-hauzkhas' },
];

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CACHE_MAX_ENTRIES = 1000;
const RATE_LIMIT_WINDOW_MS = 10 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 30;
const EARTH_RADIUS_KM = 6371;

interface CacheEntry {
  expiresAt: number;
  suggestions: LocationAutocompleteSuggestion[];
  degraded: boolean;
}

export class LocationService {
  private static autocompleteCache = new Map<string, CacheEntry>();
  private static rateBuckets = new Map<string, number[]>();

  static clearCache(): void {
    this.autocompleteCache.clear();
    this.rateBuckets.clear();
  }

  static hasValidCoordinates(loc?: Partial<ProfileLocationRecord> | null): boolean {
    return (
      Boolean(loc) &&
      typeof loc!.latitude === 'number' &&
      Number.isFinite(loc!.latitude) &&
      typeof loc!.longitude === 'number' &&
      Number.isFinite(loc!.longitude) &&
      loc!.latitude >= -90 &&
      loc!.latitude <= 90 &&
      loc!.longitude >= -180 &&
      loc!.longitude <= 180
    );
  }

  static calculateHaversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return EARTH_RADIUS_KM * c;
  }

  static roundDistanceKm(rawKm: number): number {
    if (!Number.isFinite(rawKm) || rawKm < 0) return 1;
    return Math.max(1, Math.round(rawKm));
  }

  static computeBoundingBox(lat: number, lng: number, radiusKm: number): BoundingBox {
    const latDelta = radiusKm / 111.045;
    const cosLat = Math.max(0.1, Math.cos((lat * Math.PI) / 180));
    const lngDelta = radiusKm / (111.045 * cosLat);
    return {
      minLat: lat - latDelta,
      maxLat: lat + latDelta,
      minLng: lng - lngDelta,
      maxLng: lng + lngDelta,
    };
  }

  /**
   * Strips exact coordinates, place IDs, and migration flags before exposing a location to other users.
   */
  static toPublicLocation(loc?: Partial<ProfileLocationRecord> | null, legacySuburbs?: string[]): PublicProfileLocation | undefined {
    if (loc && (loc.displayName || loc.area || loc.city)) {
      const area = (loc.area || '').trim();
      const city = (loc.city || '').trim();
      const displayName = (loc.displayName || [area, city].filter(Boolean).join(', ')).trim();
      return {
        displayName,
        area: area || displayName,
        city,
      };
    }
    if (Array.isArray(legacySuburbs) && legacySuburbs.length > 0) {
      const resolved = this.resolveCuratedByCodeOrText(legacySuburbs[0]);
      if (resolved) {
        return {
          displayName: resolved.displayName,
          area: resolved.area,
          city: resolved.city,
        };
      }
      const pretty = this.formatPrettyToken(legacySuburbs[0]);
      return { displayName: pretty, area: pretty, city: '' };
    }
    return undefined;
  }

  /**
   * Coarsens coordinates deterministically (~1.1 km grid + deterministic micro-jitter) when needed internally.
   */
  static fuzzCoordinates(lat: number, lng: number, seed = ''): { latitude: number; longitude: number } {
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
      hash = (hash * 31 + seed.charCodeAt(i)) | 0;
    }
    const latOffset = (((hash % 11) - 5) * 0.0015);
    const lngOffset = ((((hash >> 4) % 11) - 5) * 0.0015);
    return {
      latitude: Number((Math.round(lat * 100) / 100 + latOffset).toFixed(4)),
      longitude: Number((Math.round(lng * 100) / 100 + lngOffset).toFixed(4)),
    };
  }

  static formatPrettyToken(raw: string): string {
    const clean = String(raw || '').trim();
    if (!clean) return '';
    return clean
      .split(/[\s_]+/)
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  }

  static resolveCuratedByCodeOrText(query: string): LocationAutocompleteSuggestion | undefined {
    const q = String(query || '').trim();
    if (!q) return undefined;
    const upper = q.toUpperCase();
    const lower = q.toLowerCase();
    return (
      CURATED_INDIA_LOCATIONS.find((loc) => loc.suburbCode === upper) ||
      CURATED_INDIA_LOCATIONS.find((loc) => loc.area.toLowerCase() === lower || loc.displayName.toLowerCase() === lower)
    );
  }

  /**
   * Normalizes incoming structured location or migrates legacy arrays cleanly without dropping labels.
   */
  static normalizeProfileLocation(
    rawLocation?: any,
    legacyPreferredLocations?: any[],
    legacyPreferredSuburbs?: string[]
  ): ProfileLocationRecord | undefined {
    const candidate =
      rawLocation && typeof rawLocation === 'object'
        ? rawLocation
        : Array.isArray(legacyPreferredLocations) && legacyPreferredLocations.length > 0
          ? legacyPreferredLocations[0]
          : undefined;

    if (candidate && typeof candidate === 'object') {
      const area = String(candidate.area || candidate.name || '').trim();
      const city = String(candidate.city || '').trim();
      const displayName = String(
        candidate.displayName || [area, city].filter(Boolean).join(', ') || area
      ).trim();

      const lat = candidate.latitude ?? candidate.lat;
      const lng = candidate.longitude ?? candidate.lng;
      const hasCoords =
        typeof lat === 'number' &&
        Number.isFinite(lat) &&
        typeof lng === 'number' &&
        Number.isFinite(lng) &&
        lat >= -90 &&
        lat <= 90 &&
        lng >= -180 &&
        lng <= 180;

      if (hasCoords && displayName) {
        return {
          displayName,
          area: area || displayName.split(',')[0].trim(),
          city: city || (displayName.split(',')[1] ? displayName.split(',')[1].trim() : ''),
          latitude: Number(lat),
          longitude: Number(lng),
          provider: String(candidate.provider || (candidate.placeId?.startsWith('osm') ? 'nominatim' : 'curated')),
          providerPlaceId: String(candidate.providerPlaceId || candidate.placeId || `loc-${area.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`),
          needsReselect: false,
        };
      }

      if (displayName) {
        const matched = this.resolveCuratedByCodeOrText(area || displayName);
        if (matched) {
          return {
            displayName: matched.displayName,
            area: matched.area,
            city: matched.city,
            latitude: matched.latitude,
            longitude: matched.longitude,
            provider: 'legacy_migrated',
            providerPlaceId: matched.providerPlaceId,
            needsReselect: false,
          };
        }
        return {
          displayName,
          area: area || displayName,
          city,
          latitude: null,
          longitude: null,
          provider: 'legacy_unmatched',
          providerPlaceId: '',
          needsReselect: true,
        };
      }
    }

    if (Array.isArray(legacyPreferredSuburbs) && legacyPreferredSuburbs.length > 0) {
      const firstCode = String(legacyPreferredSuburbs[0] || '').trim();
      if (!firstCode) return undefined;
      const curated = this.resolveCuratedByCodeOrText(firstCode);
      if (curated) {
        return {
          displayName: curated.displayName,
          area: curated.area,
          city: curated.city,
          latitude: curated.latitude,
          longitude: curated.longitude,
          provider: 'legacy_migrated',
          providerPlaceId: curated.providerPlaceId,
          needsReselect: false,
        };
      }
      const pretty = this.formatPrettyToken(firstCode);
      return {
        displayName: pretty,
        area: pretty,
        city: '',
        latitude: null,
        longitude: null,
        provider: 'legacy_unmatched',
        providerPlaceId: '',
        needsReselect: true,
      };
    }

    return undefined;
  }

  /**
   * Filters (when maxDistanceKm is 10..100) and orders candidates by proximity from the viewer.
   * Tie-breaks by compatibilityScore descending when distances fall within the same ~1 km band.
   * Profiles without valid coordinates always appear last in unfiltered views and are excluded under strict radius caps.
   */
  static sortAndFilterByDistance<
    T extends {
      location?: ProfileLocationRecord;
      compatibilityScore: number;
      userId?: string;
    },
  >(
    viewerLocation: ProfileLocationRecord | undefined,
    candidates: T[],
    maxDistanceKm?: number | null
  ): {
    items: Array<T & { distanceKm?: number }>;
    viewerHasLocation: boolean;
  } {
    const viewerHasLocation = this.hasValidCoordinates(viewerLocation);
    if (!viewerHasLocation) {
      return {
        viewerHasLocation: false,
        items: candidates.map((c) => ({ ...c })),
      };
    }

    const vLat = viewerLocation!.latitude as number;
    const vLng = viewerLocation!.longitude as number;
    const radiusLimit =
      typeof maxDistanceKm === 'number' && Number.isFinite(maxDistanceKm) && maxDistanceKm > 0 && maxDistanceKm <= 100
        ? maxDistanceKm
        : null;
    const bbox = radiusLimit ? this.computeBoundingBox(vLat, vLng, radiusLimit) : null;

    const annotated: Array<{ item: T; rawKm: number | null; distanceKm?: number }> = [];

    for (const c of candidates) {
      if (!this.hasValidCoordinates(c.location)) {
        if (radiusLimit === null) {
          annotated.push({ item: c, rawKm: null, distanceKm: undefined });
        }
        continue;
      }

      const cLat = c.location!.latitude as number;
      const cLng = c.location!.longitude as number;

      if (bbox && (cLat < bbox.minLat || cLat > bbox.maxLat || cLng < bbox.minLng || cLng > bbox.maxLng)) {
        continue;
      }

      const rawKm = this.calculateHaversineKm(vLat, vLng, cLat, cLng);
      if (radiusLimit !== null && rawKm > radiusLimit) {
        continue;
      }

      annotated.push({
        item: c,
        rawKm,
        distanceKm: this.roundDistanceKm(rawKm),
      });
    }

    annotated.sort((a, b) => {
      const aHas = a.rawKm !== null;
      const bHas = b.rawKm !== null;
      if (aHas !== bHas) return aHas ? -1 : 1;
      if (a.rawKm !== null && b.rawKm !== null) {
        // Transitive 1 km band comparator so candidates within ~1 km tie-break by compatibility score
        const aBand = Math.floor(a.rawKm);
        const bBand = Math.floor(b.rawKm);
        if (aBand !== bBand) return aBand - bBand;
        if (b.item.compatibilityScore !== a.item.compatibilityScore) {
          return b.item.compatibilityScore - a.item.compatibilityScore;
        }
        return a.rawKm - b.rawKm;
      }
      return b.item.compatibilityScore - a.item.compatibilityScore;
    });

    return {
      viewerHasLocation: true,
      items: annotated.map((entry) => ({
        ...entry.item,
        ...(entry.distanceKm !== undefined ? { distanceKm: entry.distanceKm } : {}),
      })),
    };
  }

  private static enforceRateLimit(rateKey: string): void {
    const now = Date.now();
    const recent = (this.rateBuckets.get(rateKey) || []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
    if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
      throw new RateLimitError('Too many location searches. Please wait a moment and try again.');
    }
    recent.push(now);
    this.rateBuckets.set(rateKey, recent);
  }

  private static matchCurated(query: string): LocationAutocompleteSuggestion[] {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const tokens = q.split(/[\s,]+/).filter(Boolean);
    const scored = CURATED_INDIA_LOCATIONS.map((loc) => {
      const hayArea = loc.area.toLowerCase();
      const hayCity = loc.city.toLowerCase();
      const hayFull = loc.displayName.toLowerCase();
      let rank = 0;
      if (hayArea.startsWith(q)) rank = 100;
      else if (hayCity.startsWith(q)) rank = 80;
      else if (tokens.every((t) => hayFull.includes(t))) rank = 60;
      else if (hayFull.includes(q)) rank = 40;
      return { loc, rank };
    })
      .filter((x) => x.rank > 0)
      .sort((a, b) => b.rank - a.rank);

    return scored.slice(0, 6).map((x) => ({ ...x.loc }));
  }

  /**
   * Server-side pan-India place autocomplete proxy (Geoapify primary + curated fallback).
   */
  static async searchAutocomplete(
    rawQuery: string,
    opts: {
      rateKey?: string;
      nearLat?: number;
      nearLng?: number;
      fetcher?: typeof fetch;
    } = {}
  ): Promise<{ suggestions: LocationAutocompleteSuggestion[]; degraded: boolean }> {
    const cleanQuery = String(rawQuery || '')
      .replace(/[<>{}]/g, ' ')
      .trim()
      .slice(0, 80);

    if (cleanQuery.length < 2) {
      return { suggestions: [], degraded: false };
    }

    this.enforceRateLimit(opts.rateKey || 'anonymous');

    const biasKey =
      typeof opts.nearLat === 'number' && typeof opts.nearLng === 'number'
        ? `${opts.nearLat.toFixed(1)},${opts.nearLng.toFixed(1)}`
        : 'in';
    const cacheKey = `${cleanQuery.toLowerCase()}::${biasKey}`;

    const cached = this.autocompleteCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return { suggestions: cached.suggestions.map((s) => ({ ...s })), degraded: cached.degraded };
    }

    const localMatches = this.matchCurated(cleanQuery);
    const apiKey = env.GEOAPIFY_API_KEY;
    const fetchFn = opts.fetcher || (typeof fetch === 'function' ? fetch : undefined);

    let providerSuggestions: LocationAutocompleteSuggestion[] = [];
    let degraded = false;

    if (apiKey && fetchFn && (env.NODE_ENV !== 'test' || opts.fetcher)) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      try {
        const params = new URLSearchParams({
          text: cleanQuery,
          filter: 'countrycode:in',
          limit: '6',
          format: 'json',
          apiKey,
        });
        if (
          typeof opts.nearLat === 'number' &&
          Number.isFinite(opts.nearLat) &&
          typeof opts.nearLng === 'number' &&
          Number.isFinite(opts.nearLng)
        ) {
          params.set('bias', `proximity:${opts.nearLng},${opts.nearLat}`);
        }
        const url = `https://api.geoapify.com/v1/geocode/autocomplete?${params.toString()}`;
        const res = await fetchFn(url, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        if (res && res.ok) {
          const payload = (await res.json()) as { results?: Array<Record<string, any>> };
          const rows = Array.isArray(payload?.results) ? payload.results : [];
          providerSuggestions = rows
            .filter((r) => typeof r.lat === 'number' && typeof r.lon === 'number')
            .map((r) => {
              const area = String(r.suburb || r.neighbourhood || r.district || r.town || r.city || cleanQuery).trim();
              const city = String(r.city || r.county || r.state_district || r.state || '').trim();
              const displayName = [area, city].filter(Boolean).join(', ') || String(r.formatted || cleanQuery);
              return {
                displayName,
                area,
                city,
                latitude: Number(r.lat),
                longitude: Number(r.lon),
                provider: 'geoapify',
                providerPlaceId: String(r.place_id || `geoapify-${r.lat}-${r.lon}`),
              };
            });
        } else {
          degraded = true;
        }
      } catch {
        degraded = true;
      } finally {
        clearTimeout(timer);
      }
    }

    const merged: LocationAutocompleteSuggestion[] = [...localMatches];
    for (const item of providerSuggestions) {
      const duplicate = merged.some(
        (m) =>
          (item.providerPlaceId && m.providerPlaceId === item.providerPlaceId) ||
          (m.area.toLowerCase() === item.area.toLowerCase() && m.city.toLowerCase() === item.city.toLowerCase())
      );
      if (!duplicate) {
        merged.push(item);
      }
    }

    const suggestions = merged.slice(0, 8);
    if (this.autocompleteCache.size >= CACHE_MAX_ENTRIES) {
      const oldestKey = this.autocompleteCache.keys().next().value;
      if (oldestKey) this.autocompleteCache.delete(oldestKey);
    }
    this.autocompleteCache.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      suggestions,
      degraded,
    });

    return { suggestions, degraded };
  }

  /**
   * Reverse geocodes browser GPS coordinates via server proxy (Geoapify or nearest curated city locality).
   */
  static async reverseGeocode(
    lat: number,
    lng: number,
    opts: { fetcher?: typeof fetch } = {}
  ): Promise<LocationAutocompleteSuggestion | null> {
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return null;
    }

    const apiKey = env.GEOAPIFY_API_KEY;
    const fetchFn = opts.fetcher || (typeof fetch === 'function' ? fetch : undefined);

    if (apiKey && fetchFn && (env.NODE_ENV !== 'test' || opts.fetcher)) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      try {
        const params = new URLSearchParams({
          lat: String(lat),
          lon: String(lng),
          format: 'json',
          apiKey,
        });
        const res = await fetchFn(`https://api.geoapify.com/v1/geocode/reverse?${params.toString()}`, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        if (res && res.ok) {
          const data = (await res.json()) as { results?: Array<Record<string, any>> };
          const top = Array.isArray(data?.results) ? data.results[0] : null;
          if (top) {
            const area = String(top.suburb || top.neighbourhood || top.town || top.city || 'Selected Area').trim();
            const city = String(top.city || top.state_district || top.state || '').trim();
            return {
              displayName: [area, city].filter(Boolean).join(', '),
              area,
              city,
              latitude: lat,
              longitude: lng,
              provider: 'geoapify',
              providerPlaceId: String(top.place_id || `geoapify-rev-${lat.toFixed(4)}-${lng.toFixed(4)}`),
            };
          }
        }
      } catch {
        // Fallback to nearest curated city hub
      } finally {
        clearTimeout(timer);
      }
    }

    let nearest: LocationAutocompleteSuggestion | null = null;
    let nearestDist = Infinity;
    for (const loc of CURATED_INDIA_LOCATIONS) {
      const d = this.calculateHaversineKm(lat, lng, loc.latitude, loc.longitude);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = loc;
      }
    }
    if (nearest && nearestDist <= 30) {
      return {
        ...nearest,
        latitude: lat,
        longitude: lng,
        provider: 'gps_curated',
      };
    }

    return {
      displayName: 'Current Area',
      area: 'Current Area',
      city: '',
      latitude: lat,
      longitude: lng,
      provider: 'gps',
      providerPlaceId: `gps-${lat.toFixed(3)}-${lng.toFixed(3)}`,
    };
  }
}

