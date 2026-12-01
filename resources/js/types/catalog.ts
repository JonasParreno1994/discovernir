import type { Paginated } from '@/types/tenancy';
export type Choice = { id: number; name: string; slug?: string };
export type LguMapLocation = {
    name: string;
    province: string;
    boundary:
        | { type: 'Polygon'; coordinates: number[][][] }
        | { type: 'MultiPolygon'; coordinates: number[][][][] }
        | null;
};
export type Hours = { day: number; opens: string; closes: string };
export type Rate = {
    label: string;
    amount: string;
    currency: string;
    effective_from: string;
    effective_until: string | null;
};
export type ListingData = {
    title: string;
    category_id: string | number;
    description: string;
    activities?: string[];
    barangay_id: string | number;
    address: string;
    latitude: string;
    longitude: string;
    location_accuracy: string;
    operating_status: string;
    closure_reason: string;
    accessibility: string;
    facilities: string[];
    services: string[];
    hours: Hours[];
    rates: Rate[];
    contact_email: string;
    contact_phone: string;
    website: string;
    source_name: string;
    source_url: string;
    source_date: string;
    registration_reference?: string;
    room_count?: string | number;
    guest_capacity?: string | number;
};
export type Revision = {
    id: number;
    version: number;
    lock_version: number;
    status: string;
    title: string;
    latitude?: string | null;
    longitude?: string | null;
    registration_reference: string | null;
    data: Partial<ListingData> & { category?: Choice };
    review_notes: string | null;
};
export type Listing = {
    id: number;
    kind: string;
    slug: string;
    published_revision_id: number | null;
    latest_revision?: Revision;
    actions?: { edit: boolean; delete: boolean };
    thumbnail?: { url: string; alt_text: string } | null;
    organization: { name: string };
    lgu: { name: string };
};
export type Photo = {
    id: number;
    alt_text: string;
    credit: string;
    license: string;
    source_url: string | null;
};
export type CatalogIndexProps = {
    kind: string;
    search: string;
    listings: Paginated<Listing>;
};
export type CatalogDetailProps = {
    listing: Listing & { featured: boolean };
    revision: Revision;
    categories: Choice[];
    activityOptions?: Record<string, string>;
    barangays: Choice[];
    locationLgu?: LguMapLocation | null;
    reviewMode: boolean;
    media: Photo[];
    permissions: {
        edit: boolean;
        publish: boolean;
        feature: boolean;
        delete: boolean;
        review: boolean;
        withdraw: boolean;
    };
    history: {
        id: number;
        version: number;
        status: string;
        submitted_at: string | null;
        reviewed_at: string | null;
        review_notes: string | null;
    }[];
    events: { id: number; action: string; created_at: string }[];
};
