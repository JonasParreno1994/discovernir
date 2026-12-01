import { Link, useForm, usePage } from '@inertiajs/react';
import { ErrorList, Field, SelectField } from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import { login } from '@/routes/tourist';
import { notice as verifyEmail } from '@/routes/verification';
import { formatPrice, type Offer } from '@/types/reservations';

export default function PublicReservationOffers({
    reservationUrl,
    roomCount,
    guestCapacity,
    offers,
    canReserve,
    today,
}: {
    reservationUrl: string | null;
    roomCount?: string | number;
    guestCapacity?: string | number;
    offers: Offer[];
    canReserve: boolean;
    today: string;
}) {
    const form = useForm({
        offer_id: '',
        starts_on: '',
        ends_on: '',
        units: '1',
        guests: '1',
    });
    const { auth } = usePage().props;
    const selected = offers.find(
        (offer) => String(offer.id) === form.data.offer_id,
    );

    const hasRoomCount = roomCount != null && roomCount !== '';
    const hasGuestCapacity = guestCapacity != null && guestCapacity !== '';

    return (
        <section
            className="mt-8 rounded-2xl border border-stone-200 bg-white p-5 sm:p-7"
            aria-labelledby="reservation-offers"
        >
            <h2
                id="reservation-offers"
                className="text-xl font-semibold text-brand-950"
            >
                Rooms and Rates
            </h2>
            {(hasRoomCount || hasGuestCapacity) && (
                <dl className="mt-4 flex flex-wrap gap-x-10 gap-y-3 text-stone-700">
                    {hasRoomCount && (
                        <div>
                            <dt className="text-sm">Total rooms</dt>
                            <dd className="text-lg font-semibold text-brand-950">
                                {roomCount}
                            </dd>
                        </div>
                    )}
                    {hasGuestCapacity && (
                        <div>
                            <dt className="text-sm">Total guest capacity</dt>
                            <dd className="text-lg font-semibold text-brand-950">
                                {guestCapacity}
                            </dd>
                        </div>
                    )}
                </dl>
            )}
            {offers.length === 0 && !hasRoomCount && !hasGuestCapacity && (
                <p className="mt-3 text-sm text-stone-600">
                    Room details are currently unavailable.
                </p>
            )}
            {offers.length > 0 && (
                <ul className="my-4 grid gap-3 sm:grid-cols-2">
                    {offers.map((offer) => (
                        <li
                            className="min-w-0 overflow-hidden rounded-xl border border-stone-200"
                            key={offer.id}
                        >
                            {offer.photos[0] && (
                                <img
                                    src={offer.photos[0].url}
                                    alt={`${offer.name} cover photo`}
                                    className="aspect-video w-full object-cover"
                                    loading="lazy"
                                />
                            )}
                            {offer.photos.length > 1 && (
                                <div className="flex gap-2 overflow-x-auto px-4 pt-3">
                                    {offer.photos
                                        .slice(1)
                                        .map((photo, index) => (
                                            <a
                                                key={photo.id}
                                                href={photo.url}
                                                target="_blank"
                                                rel="noreferrer"
                                            >
                                                <img
                                                    src={photo.url}
                                                    alt={`View ${offer.name} photo ${index + 2}`}
                                                    className="aspect-video w-24 max-w-none rounded-md object-cover"
                                                    loading="lazy"
                                                />
                                            </a>
                                        ))}
                                </div>
                            )}
                            <div className="space-y-2 p-4">
                                <h3 className="font-semibold wrap-anywhere">
                                    {offer.name}
                                </h3>
                                <p className="mt-1 text-sm">
                                    {formatPrice(offer.price)} per{' '}
                                    {offer.kind === 'nightly'
                                        ? 'unit per night'
                                        : 'unit per day'}{' '}
                                    · Up to {offer.capacity} per unit
                                </p>
                                {(offer.bed_setup ||
                                    offer.area_sqm ||
                                    offer.amenities) && (
                                    <dl className="space-y-1 text-sm text-stone-700">
                                        {offer.bed_setup && (
                                            <div>
                                                <dt className="inline font-medium">
                                                    Beds{' '}
                                                </dt>
                                                <dd className="inline wrap-anywhere">
                                                    {offer.bed_setup}
                                                </dd>
                                            </div>
                                        )}
                                        {offer.area_sqm && (
                                            <div>
                                                <dt className="inline font-medium">
                                                    Area{' '}
                                                </dt>
                                                <dd className="inline">
                                                    {offer.area_sqm} m²
                                                </dd>
                                            </div>
                                        )}
                                        {offer.amenities && (
                                            <div>
                                                <dt className="inline font-medium">
                                                    Amenities{' '}
                                                </dt>
                                                <dd className="inline wrap-anywhere whitespace-pre-line">
                                                    {offer.amenities}
                                                </dd>
                                            </div>
                                        )}
                                    </dl>
                                )}
                                {offer.description && (
                                    <p className="mt-2 text-sm break-words whitespace-pre-wrap text-stone-600">
                                        {offer.description}
                                    </p>
                                )}
                            </div>
                        </li>
                    ))}
                </ul>
            )}
            {reservationUrl &&
                offers.length > 0 &&
                (canReserve && !auth.user?.email_verified_at ? (
                    <Button asChild>
                        <Link href={verifyEmail()}>
                            Verify Email To Reserve
                        </Link>
                    </Button>
                ) : canReserve ? (
                    <form
                        className="space-y-4 border-t pt-4"
                        onSubmit={(event) => {
                            event.preventDefault();
                            form.post(reservationUrl, {
                                preserveScroll: true,
                            });
                        }}
                    >
                        <p className="text-sm text-stone-600">
                            The enterprise confirms availability after you
                            submit your request.
                        </p>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <SelectField
                                id="reservation-offer"
                                label="Offer"
                                required
                                value={form.data.offer_id}
                                onChange={(event) =>
                                    form.setData({
                                        ...form.data,
                                        offer_id: event.target.value,
                                        ends_on: '',
                                    })
                                }
                            >
                                <option value="">Choose an offer</option>
                                {offers.map((offer) => (
                                    <option key={offer.id} value={offer.id}>
                                        {offer.name}
                                    </option>
                                ))}
                            </SelectField>
                            <Field
                                id="reservation-start"
                                label={
                                    selected?.kind === 'day_use'
                                        ? 'Visit date'
                                        : 'Check-in date'
                                }
                                required
                                type="date"
                                min={today}
                                value={form.data.starts_on}
                                onChange={(event) =>
                                    form.setData(
                                        'starts_on',
                                        event.target.value,
                                    )
                                }
                            />
                            {selected?.kind === 'nightly' && (
                                <Field
                                    id="reservation-end"
                                    label="Checkout date"
                                    required
                                    type="date"
                                    min={form.data.starts_on || today}
                                    value={form.data.ends_on}
                                    onChange={(event) =>
                                        form.setData(
                                            'ends_on',
                                            event.target.value,
                                        )
                                    }
                                />
                            )}
                            <Field
                                id="reservation-units"
                                label="Number of units"
                                required
                                type="number"
                                min={1}
                                max={1000}
                                value={form.data.units}
                                onChange={(event) =>
                                    form.setData('units', event.target.value)
                                }
                            />
                            <Field
                                id="reservation-guests"
                                label="Number of guests"
                                required
                                type="number"
                                min={1}
                                max={1000}
                                value={form.data.guests}
                                onChange={(event) =>
                                    form.setData('guests', event.target.value)
                                }
                            />
                        </div>
                        <ErrorList errors={form.errors} />
                        <Button disabled={form.processing}>
                            Request Reservation
                        </Button>
                    </form>
                ) : auth.user ? (
                    <p className="text-sm text-stone-600">
                        Sign in with a tourist account to request a reservation.
                    </p>
                ) : (
                    <Button asChild>
                        <Link href={login()}>
                            Sign In As A Tourist To Reserve
                        </Link>
                    </Button>
                ))}
        </section>
    );
}
