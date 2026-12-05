import { apiBaseUrl, describeError } from '@/lib/api';

export type TouristUser = { id: number; name: string; email: string; email_verified: boolean; requiresTravelPreferences?: boolean };
export type TouristCredentials = { token: string; user: TouristUser };
export type TouristOrigin =
    | { type: 'domestic'; province: string; municipality: string }
    | { type: 'foreign'; country: string };
export type TouristCompanion = { name: string; birthdate: string; contact_number: string };
export type TouristTripInput = {
    travel_start_date: string;
    travel_end_date: string;
    companions: TouristCompanion[];
};
export type TouristPreferences = {
    budget: string | number | null;
    stay_nights: string | number | null;
    activities: string[];
    categories: number[];
    province_id: number | null;
    lgu_id: number | null;
};

type Choice = { id: number; name: string };
type TripSummary = { startedOn: string; companionNames: string[] };

export type TouristAccount = {
    user: TouristUser;
    requiresTravelPreferences: boolean;
    origin: TouristOrigin | null;
    companionNames: string[];
    currentTripId: number | null;
    trips: (TripSummary & { id: number; travelStartDate: string | null; travelEndDate: string | null })[];
    registrationTrip: TripSummary | null;
    maxCompanions: number;
    today: string;
    visitCode: string | null;
    visitQr: string | null;
    preferences: TouristPreferences | null;
    preferenceOptions: {
        activities: Record<string, string>;
        categories: Choice[];
        provinces: Choice[];
        lgus: (Choice & { province_id: number })[];
    };
    recommendations: {
        id: number; title: string; lgu: string; url: string; reasons: string[]; activities: string[];
    }[];
    enterpriseRecommendations: {
        id: number; title: string; lgu: string; url: string; rate: { label: string; amount: number };
    }[];
};

export type TouristReservation = {
    reference: string;
    business: string;
    offer_kind: string;
    offer_name: string;
    status: string;
    starts_on: string;
    ends_on: string | null;
    guests: number;
    units: number;
    total: string | number;
    can_cancel: boolean;
};

export type TouristReservations = {
    today: string;
    reservations: { data: TouristReservation[]; current_page: number; last_page: number };
};

export type ReservationOffer = {
    id: number;
    name: string;
    kind: 'nightly' | 'day_use';
    description: string | null;
    bed_setup: string | null;
    area_sqm: number | string | null;
    amenities: string | null;
    price: string | number;
    capacity: number;
    photos: string[];
};

type ReservationRequest = {
    offer_id: number;
    starts_on: string;
    ends_on?: string;
    units: string;
    guests: string;
};

export class TouristApiError extends Error {
    constructor(
        public readonly status: number,
        message: string,
        public readonly errors: Record<string, string[]> = {},
    ) {
        super(message);
        this.name = 'TouristApiError';
    }
}

export function mobileUrl(portal: 'tourist' | 'enterprise', path: string) {
    if (!apiBaseUrl) {
        throw new TouristApiError(0, 'The Discover NIR server address is missing. Set EXPO_PUBLIC_API_URL.');
    }

    return `${apiBaseUrl}/api/mobile/${portal}${path}`;
}

export type MobileRequestOptions = { method?: string; body?: FormData | Record<string, unknown>; token?: string; workspace?: number };

export async function mobileRequest<T>(portal: 'tourist' | 'enterprise', path: string, options: MobileRequestOptions = {}): Promise<T> {
    const url = mobileUrl(portal, path);
    const multipart = options.body instanceof FormData;
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (options.token) headers.Authorization = `Bearer ${options.token}`;
    if (portal === 'enterprise' && options.workspace) headers['X-Enterprise-Workspace'] = String(options.workspace);
    if (options.body && !multipart) headers['Content-Type'] = 'application/json';

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), multipart ? 90_000 : 20_000);

    try {
        const response = await fetch(url, {
            method: options.method,
            headers,
            body: multipart ? options.body as FormData : JSON.stringify(options.body),
            credentials: 'omit',
            signal: controller.signal,
        });

        if (!response.ok) {
            const payload = await response.json().catch(() => null) as {
                message?: string;
                errors?: Record<string, string[]>;
            } | null;
            const message = response.status === 413
                ? portal === 'tourist' ? 'The upload is too large. Each document must be 3 MB or smaller.' : 'The upload is too large. Choose smaller files and try again.'
                : response.status === 429
                    ? 'Too many requests. Wait a minute and try again.'
                    : response.status >= 500
                        ? 'The server could not complete your request. Try again.'
                        : payload?.message ?? 'The server could not complete your request.';
            throw new TouristApiError(response.status, message, payload?.errors);
        }

        return (response.status === 204 ? undefined : await response.json()) as T;
    } catch (error) {
        if (error instanceof TouristApiError) throw error;
        throw new TouristApiError(0, describeError(error));
    } finally {
        clearTimeout(timeout);
    }
}

export const touristRequest = <T>(path: string, options?: MobileRequestOptions) => mobileRequest<T>('tourist', path, options);

export const getTouristAccount = (token: string) => touristRequest<TouristAccount>('/account', { token });
export const updateTouristOrigin = (token: string, origin: TouristOrigin) =>
    touristRequest<void>('/origin', { method: 'PATCH', token, body: { origin } });
export const updateTouristPreferences = (token: string, preferences: TouristPreferences) =>
    touristRequest<void>('/preferences', { method: 'PATCH', token, body: preferences });
export const startTouristTrip = (token: string, trip: TouristTripInput) =>
    touristRequest<void>('/trips', { method: 'POST', token, body: trip });
export const resendTouristVerification = (token: string) =>
    touristRequest<void>('/verification-notification', { method: 'POST', token });
export const getTouristReservations = (token: string, page = 1) =>
    touristRequest<TouristReservations>(`/reservations?page=${page}`, { token });
export const cancelTouristReservation = (token: string, reference: string) =>
    touristRequest<void>(`/reservations/${encodeURIComponent(reference)}/cancel`, { method: 'PATCH', token });
export const touristQrUrl = () => mobileUrl('tourist', '/qr');
export const getReservationOffers = (slug: string) =>
    touristRequest<{ today: string; offers: ReservationOffer[] }>(`/businesses/${encodeURIComponent(slug)}/offers`);
export const requestTouristReservation = (token: string, slug: string, reservation: ReservationRequest) =>
    touristRequest<void>(`/businesses/${encodeURIComponent(slug)}/reservations`, {
        method: 'POST', token, body: reservation,
    });
