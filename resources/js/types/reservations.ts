export type Offer = {
    id: number;
    name: string;
    kind: 'nightly' | 'day_use';
    description: string | null;
    bed_setup: string | null;
    area_sqm: number | null;
    amenities: string | null;
    photos: { id: number; url: string }[];
    price: string;
    capacity: number;
};

export type ManagedOffer = Offer & { units: number; is_active: boolean };

export type Reservation = {
    reference: string;
    offer_name: string;
    offer_kind: Offer['kind'];
    starts_on: string;
    ends_on: string;
    units: number;
    guests: number;
    total: string;
    status: 'pending' | 'confirmed' | 'declined' | 'cancelled';
};

const pesos = new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
});

export const formatPrice = (amount: string) => pesos.format(Number(amount));
