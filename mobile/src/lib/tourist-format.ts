import type { TouristAccount } from '@/lib/tourist-api';

const shortDate = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });

export function formatDate(value: string) {
    const date = new Date(`${value.slice(0, 10)}T00:00:00`);
    return Number.isNaN(date.getTime()) ? value : shortDate.format(date);
}

export function describeOrigin(account: TouristAccount) {
    const origin = account.origin;
    if (!origin) return null;
    return origin.type === 'foreign' ? origin.country : [origin.municipality, origin.province].filter(Boolean).join(', ');
}

export function describeCurrentTrip(account: TouristAccount) {
    const trip = account.trips.find((item) => item.id === account.currentTripId);
    if (trip?.travelStartDate && trip.travelEndDate) {
        return `${formatDate(trip.travelStartDate)} – ${formatDate(trip.travelEndDate)}`;
    }
    const started = trip?.startedOn ?? account.registrationTrip?.startedOn;
    return started ? `Since ${formatDate(started)}` : 'No trip yet';
}
