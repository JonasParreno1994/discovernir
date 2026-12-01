import type { ListingData, Photo } from '@/types/catalog';

export type Destination = Pick<
    Partial<ListingData>,
    | 'description'
    | 'address'
    | 'operating_status'
    | 'closure_reason'
    | 'accessibility'
    | 'hours'
    | 'rates'
    | 'room_count'
    | 'guest_capacity'
    | 'contact_email'
    | 'contact_phone'
    | 'website'
> & {
    id: number;
    kind: 'attraction' | 'enterprise';
    slug: string;
    title: string;
    lgu: { id: number; name: string };
    barangay_name?: string | null;
    category?: { name: string };
    latitude: string | null;
    longitude: string | null;
    photos: (Omit<Photo, 'id'> & { url: string })[];
};

export type ExplorerOptions = {
    provinces: { id: number; name: string }[];
    lgus: {
        id: number;
        province_id: number;
        psgc_code: string;
        name: string;
    }[];
    categories: { slug: string; name: string }[];
    regionId: number | null;
};

export type DestinationFilters = {
    search: string;
    province: string;
    lgu: string;
    categories: string[];
    page: number;
};

export const initialDestinationFilters: DestinationFilters = {
    search: '',
    province: '',
    lgu: '',
    categories: [],
    page: 1,
};
