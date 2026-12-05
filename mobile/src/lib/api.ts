// Client for the Laravel public catalog API (routes/api.php, docs/catalog-api.md).

export type ListingKind = 'attraction' | 'enterprise';

export type Photo = {
    url: string;
    alt_text: string | null;
    credit: string | null;
    license: string | null;
    width: number | null;
    height: number | null;
};

export type OpeningHours = { day: number; opens: string; closes: string };

export type Rate = {
    label: string;
    amount: string;
    currency: 'PHP';
    effective_from: string;
    effective_until: string | null;
};

export type Listing = {
    id: number;
    slug: string;
    kind: ListingKind;
    title: string;
    lgu: { id: number; name: string; psgc_code: string };
    latitude: string | null;
    longitude: string | null;
    category?: { id: number; name: string; slug: string } | null;
    description?: string | null;
    address?: string | null;
    barangay_name?: string | null;
    operating_status?: string | null;
    closure_reason?: string | null;
    accessibility?: string | null;
    facilities?: string[];
    services?: string[];
    hours?: OpeningHours[];
    rates?: Rate[];
    contact_email?: string | null;
    contact_phone?: string | null;
    website?: string | null;
    room_count?: number | null;
    guest_capacity?: number | null;
    photos: Photo[];
};

export type ListingPage = {
    listings: Listing[];
    nextPage: number | null;
};

export type CatalogFilters = {
    provinceId?: number;
    lguId?: number;
    regionId?: number;
    category?: string;
};

export type LandingPlace = { id: number; name: string };
export type LandingMunicipality = LandingPlace & { province_id: number; psgc_code: string };
export type LandingDisplay = {
    content: {
        site_name: string;
        show_header_site_name: boolean;
        header_logo_size: 'standard' | 'large' | 'extra-large';
        hero_title: string;
        hero_description: string;
        region_title: string;
        history_title: string;
        history_body: string | null;
        footer_name: string | null;
        footer_text: string | null;
        footer_labels: Record<string, string>;
    };
    logo_url: string | null;
    header_image_url: string | null;
    footer_logo_url: string | null;
    hero_urls: string[];
};
export type LandingPage = {
    display: LandingDisplay;
    provinces: LandingPlace[];
    lgus: LandingMunicipality[];
    regionId: number | null;
    categories: { name: string; slug: string }[];
    links: { map: string; explore: string };
};

export class ApiError extends Error {
    constructor(readonly status: number) {
        super(`The server answered with status ${status}.`);
    }
}

const configuredUrl = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '');

export const apiBaseUrl =
    configuredUrl && /^https?:\/\/[^/]+/.test(configuredUrl)
        ? configuredUrl
        : null;

const kindPath: Record<ListingKind, string> = {
    attraction: 'attractions',
    enterprise: 'enterprises',
};

/** Resolves a website asset path (such as a banner or logo) against the configured server. */
export function assetUrl(path?: string | null) {
    if (!path) return undefined;
    if (/^https?:\/\//i.test(path)) return path;
    return apiBaseUrl && path.startsWith('/') ? `${apiBaseUrl}${path}` : undefined;
}

/** The public website page for a listing, used when sharing it. */
export function webListingUrl(listing: Pick<Listing, 'kind' | 'slug'>) {
    if (!apiBaseUrl) return null;
    const section = listing.kind === 'enterprise' ? 'tourism-businesses' : 'destinations';
    return `${apiBaseUrl}/${section}/${encodeURIComponent(listing.slug)}`;
}

async function getJson<T>(path: string): Promise<T> {
    if (!apiBaseUrl) {
        throw new Error('EXPO_PUBLIC_API_URL is not set. See mobile/README.md.');
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);

    try {
        const response = await fetch(`${apiBaseUrl}${path}`, {
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        });
        if (!response.ok) {
            throw new ApiError(response.status);
        }

        return (await response.json()) as T;
    } finally {
        clearTimeout(timeout);
    }
}

export async function fetchListings(
    kind: ListingKind,
    options: CatalogFilters & { page?: number; search?: string; perPage?: number } = {},
): Promise<ListingPage> {
    const { page = 1, search = '', perPage = 20, provinceId, lguId, regionId, category } = options;
    const query = new URLSearchParams({ page: String(page), per_page: String(perPage) });
    const term = search.trim().slice(0, 100);
    if (term) {
        query.set('search', term);
    }
    if (provinceId) query.set('province_id', String(provinceId));
    if (lguId) query.set('lgu_id', String(lguId));
    if (regionId) query.set('region_id', String(regionId));
    if (category) query.set('category', category);

    const payload = await getJson<{
        data: Listing[];
        meta: { current_page: number; last_page: number };
    }>(`/api/public/${kindPath[kind]}?${query}`);

    return {
        listings: payload.data,
        nextPage:
            payload.meta.current_page < payload.meta.last_page
                ? payload.meta.current_page + 1
                : null,
    };
}

export const fetchLanding = () => getJson<LandingPage>('/api/public/landing');

export async function fetchListing(
    kind: ListingKind,
    slug: string,
): Promise<Listing> {
    const payload = await getJson<{ data: Listing }>(
        `/api/public/${kindPath[kind]}/${encodeURIComponent(slug)}`,
    );

    return payload.data;
}

export function describeError(error: unknown): string {
    if (error instanceof ApiError) {
        if (error.status === 404) {
            return 'This listing is no longer available.';
        }
        if (error.status === 429) {
            return 'Too many requests. Wait a minute and try again.';
        }

        return 'The server could not answer right now. Try again.';
    }
    if (error instanceof Error && error.name === 'AbortError') {
        return 'The server took too long to answer. Check your connection.';
    }
    if (error instanceof Error && error.message.includes('EXPO_PUBLIC_API_URL')) {
        return error.message;
    }

    return `Could not reach the Discover NIR server at ${apiBaseUrl}. Check that it is running and that your phone is on the same Wi-Fi.`;
}
