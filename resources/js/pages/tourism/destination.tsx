import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowUpRight,
    Accessibility,
    CircleDot,
    Clock3,
    MapPin,
    Ticket,
} from 'lucide-react';
import type { ReactNode } from 'react';
import AttractionDetail from '@/components/attraction-detail';
import PublicReservationOffers from '@/components/public-reservation-offers';
import PublicLayout from '@/layouts/public-layout';
import { cn, formatUiLabel } from '@/lib/utils';
import { home } from '@/routes';
import { map as interactiveMap } from '@/routes/tourism';
import type {
    EnterprisePageContent,
    EnterprisePagePhoto,
} from '@/types/enterprise-page';
import type { Destination } from '@/types/public-tourism';
import { formatPrice, type Offer } from '@/types/reservations';

const weekdays = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
];

export default function DestinationDetail({
    destination,
    accommodationsUrl,
    enterprisePage,
    enterprisePhotos,
    offers,
    reservationUrl,
    canReserve,
    today,
}: {
    destination: Omit<Destination, 'id' | 'slug'> & { slug?: string };
    accommodationsUrl: string | null;
    enterprisePage: EnterprisePageContent | null;
    enterprisePhotos: EnterprisePagePhoto[];
    offers: Offer[];
    reservationUrl: string | null;
    canReserve: boolean;
    today: string;
}) {
    const { display } = usePage().props;
    const {
        title,
        lgu,
        address,
        barangay_name: barangay,
        description,
        category,
        latitude,
        longitude,
        room_count: roomCount,
        guest_capacity: guestCapacity,
    } = destination;
    const heading = enterprisePage?.heading ?? title;
    const about = enterprisePage?.about ?? description;
    const enterprise = destination.kind === 'enterprise';
    const email = enterprisePage?.email || destination.contact_email;
    const phone = enterprisePage?.phone || destination.contact_phone;
    const website = enterprisePage?.website || destination.website;
    const photos =
        enterprisePage?.show_gallery === false
            ? []
            : enterprisePhotos.length
              ? enterprisePhotos.map((photo) => ({
                    ...photo,
                    credit: null,
                    license: null,
                    source_url: null,
                }))
              : destination.photos;
    const location = [address, barangay, lgu.name].filter(Boolean).join(', ');
    const directions =
        latitude != null && longitude != null
            ? `https://www.google.com/maps/dir/?${new URLSearchParams({ api: '1', destination: `${latitude},${longitude}` })}`
            : null;

    const visitDetails = destination.slug ? (
        <DestinationVisit destination={destination} directions={directions} />
    ) : null;

    return (
        <PublicLayout
            footer={
                enterprisePage?.footer
                    ? { name: title, text: enterprisePage.footer }
                    : undefined
            }
            navigation={
                <div className="flex flex-wrap gap-4 text-sm font-medium text-brand-950">
                    <Link
                        href={`${home.url()}#explore`}
                        className="py-2 hover:underline"
                    >
                        Explore
                    </Link>
                    <Link
                        href={interactiveMap()}
                        className="py-2 hover:underline"
                    >
                        Interactive Map
                    </Link>
                    <Link
                        href={`${home.url()}#tourism-partners`}
                        className="py-2 hover:underline"
                    >
                        Tourism Partners
                    </Link>
                </div>
            }
        >
            <Head
                title={`${heading} | ${display?.content.site_name ?? 'Discover NIR'}`}
            >
                {about && (
                    <meta
                        head-key="description"
                        name="description"
                        content={about.slice(0, 160)}
                    />
                )}
            </Head>
            {enterprise ? (
                <article className="py-8 sm:py-12">
                    <Link
                        href={accommodationsUrl ?? interactiveMap.url()}
                        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-brand-900 hover:underline"
                    >
                        <ArrowLeft className="size-4" aria-hidden="true" />{' '}
                        {accommodationsUrl
                            ? `Back to ${lgu.name} Accommodations`
                            : 'Back to Interactive Map'}
                    </Link>
                    {category && (
                        <p className="mt-4 text-sm font-semibold text-brand-800">
                            {category.name}
                        </p>
                    )}
                    <h1 className="mt-2 font-heading text-4xl leading-tight font-bold tracking-tight break-words text-brand-950 sm:text-6xl">
                        {heading}
                    </h1>
                    {heading !== title && (
                        <p className="mt-2 font-medium text-brand-900">
                            {title}
                        </p>
                    )}
                    {enterprisePage?.tagline && (
                        <p className="mt-2 max-w-prose text-lg break-words text-brand-800">
                            {enterprisePage.tagline}
                        </p>
                    )}
                    <p className="mt-3 flex items-start gap-2 text-stone-700">
                        <MapPin
                            className="mt-0.5 size-5 shrink-0"
                            aria-hidden="true"
                        />{' '}
                        {location}
                    </p>
                    {photos.length > 0 && (
                        <div className="mt-6 grid gap-4 sm:grid-cols-2">
                            {photos.map((photo, index) => (
                                <figure
                                    key={photo.url}
                                    className={
                                        index === 0
                                            ? 'sm:col-span-2'
                                            : undefined
                                    }
                                >
                                    <img
                                        src={photo.url}
                                        alt={photo.alt_text}
                                        loading={index === 0 ? 'eager' : 'lazy'}
                                        className="max-h-[34rem] w-full rounded-2xl bg-stone-100 object-contain"
                                    />
                                    {(photo.credit ||
                                        photo.license ||
                                        photo.source_url) && (
                                        <figcaption className="mt-1 text-xs text-stone-600">
                                            {photo.source_url ? (
                                                <a
                                                    href={photo.source_url}
                                                    className="underline"
                                                >
                                                    {photo.credit ||
                                                        'Photo Source'}
                                                </a>
                                            ) : (
                                                photo.credit
                                            )}
                                            {(photo.credit ||
                                                photo.source_url) &&
                                                photo.license &&
                                                ' · '}
                                            {photo.license}
                                        </figcaption>
                                    )}
                                </figure>
                            ))}
                        </div>
                    )}
                    {about && (
                        <p className="mt-6 max-w-prose leading-relaxed break-words whitespace-pre-line text-stone-700">
                            {about}
                        </p>
                    )}
                    <PublicReservationOffers
                        reservationUrl={reservationUrl}
                        roomCount={roomCount}
                        guestCapacity={guestCapacity}
                        offers={offers}
                        canReserve={canReserve}
                        today={today}
                    />
                    {visitDetails}
                    {enterprisePage?.services?.length ? (
                        <section
                            aria-labelledby="services-heading"
                            className="mt-8 rounded-2xl border border-stone-200 bg-white p-5 sm:p-7"
                        >
                            <h2
                                id="services-heading"
                                className="text-xl font-semibold text-brand-950"
                            >
                                Services and Amenities
                            </h2>
                            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                                {enterprisePage.services.map(
                                    (service, index) => (
                                        <li
                                            key={index}
                                            className="rounded-lg border border-stone-200 p-4 break-words"
                                        >
                                            <h3 className="font-semibold">
                                                {service.name}
                                            </h3>
                                            {service.price != null && (
                                                <p className="mt-1 text-sm font-medium text-brand-900">
                                                    {formatPrice(
                                                        String(service.price),
                                                    )}
                                                </p>
                                            )}
                                            {service.description && (
                                                <p className="mt-1 text-sm whitespace-pre-line text-stone-700">
                                                    {service.description}
                                                </p>
                                            )}
                                        </li>
                                    ),
                                )}
                            </ul>
                        </section>
                    ) : null}
                    {(email || phone || website) && (
                        <section
                            aria-labelledby="contact-heading"
                            className="mt-8 rounded-2xl border border-stone-200 bg-white p-5 sm:p-7"
                        >
                            <h2
                                id="contact-heading"
                                className="text-xl font-semibold text-brand-950"
                            >
                                Contact
                            </h2>
                            <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2 break-all text-brand-900">
                                {email && (
                                    <li>
                                        <a
                                            className="underline"
                                            href={`mailto:${email}`}
                                        >
                                            {email}
                                        </a>
                                    </li>
                                )}
                                {phone && (
                                    <li>
                                        <a
                                            className="underline"
                                            href={`tel:${phone.replace(/[^+\d]/g, '')}`}
                                        >
                                            {phone}
                                        </a>
                                    </li>
                                )}
                                {website && (
                                    <li>
                                        <a
                                            className="inline-flex items-center gap-1 underline"
                                            href={website}
                                        >
                                            Visit Website{' '}
                                            <ArrowUpRight
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        </a>
                                    </li>
                                )}
                            </ul>
                        </section>
                    )}
                </article>
            ) : (
                <AttractionDetail
                    destination={destination}
                    backUrl={`${home.url()}#explore`}
                    location={location}
                    directions={directions}
                    visitDetails={visitDetails}
                />
            )}
        </PublicLayout>
    );
}

function DestinationVisit({
    destination,
    directions,
}: {
    destination: Omit<Destination, 'id' | 'slug'>;
    directions: string | null;
}) {
    const {
        operating_status: status,
        closure_reason: closureReason,
        accessibility,
        hours,
        rates,
    } = destination;
    const attraction = destination.kind === 'attraction';

    return (
        <section
            aria-labelledby="visit-heading"
            className={cn(
                'min-w-0 rounded-2xl border border-stone-200 bg-white p-5 sm:p-7',
                !attraction && 'mt-8',
            )}
        >
            <h2
                id="visit-heading"
                className={cn(
                    'text-brand-950',
                    attraction
                        ? 'font-heading text-3xl font-bold tracking-tight'
                        : 'text-xl font-semibold',
                )}
            >
                Plan Your Visit
            </h2>
            {!attraction && directions && (
                <a
                    href={directions}
                    className="mt-2 inline-flex min-h-11 items-center gap-2 font-medium text-brand-900 hover:underline"
                >
                    Get Directions{' '}
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                </a>
            )}
            <dl
                className={cn(
                    'mt-3 text-stone-700',
                    attraction
                        ? 'divide-y divide-stone-200'
                        : 'grid gap-5 sm:grid-cols-2',
                )}
            >
                <VisitFact
                    label="Operating Status"
                    icon={CircleDot}
                    attraction={attraction}
                >
                    <dd>
                        <span
                            className={cn(
                                attraction &&
                                    status === 'open' &&
                                    'font-semibold text-brand-800',
                                attraction &&
                                    status?.endsWith('_closed') &&
                                    'font-semibold text-red-800',
                            )}
                        >
                            {status
                                ? formatUiLabel(status)
                                : 'Status Unavailable'}
                        </span>
                    </dd>
                    {closureReason && (
                        <dd className="whitespace-pre-line">{closureReason}</dd>
                    )}
                </VisitFact>
                <VisitFact
                    label="Accessibility"
                    icon={Accessibility}
                    attraction={attraction}
                >
                    <dd className="whitespace-pre-line">
                        {accessibility || 'Accessibility Details Unavailable'}
                    </dd>
                </VisitFact>
                <VisitFact label="Hours" icon={Clock3} attraction={attraction}>
                    <dd>
                        {hours?.length ? (
                            <ul>
                                {[...hours]
                                    .sort(
                                        (first, second) =>
                                            first.day - second.day,
                                    )
                                    .map((hours) => (
                                        <li key={hours.day}>
                                            {weekdays[hours.day]} {hours.opens}–
                                            {hours.closes}
                                        </li>
                                    ))}
                            </ul>
                        ) : (
                            'Hours Unavailable'
                        )}
                    </dd>
                </VisitFact>
                <VisitFact label="Fees" icon={Ticket} attraction={attraction}>
                    <dd>
                        {rates?.length ? (
                            <ul className="space-y-1">
                                {rates.map((rate, index) => (
                                    <li key={index}>
                                        {rate.label} · {rate.currency}{' '}
                                        {rate.amount}
                                        <span className="block text-xs">
                                            {rate.effective_from}
                                            {rate.effective_until
                                                ? ` to ${rate.effective_until}`
                                                : ' onward'}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            'Fees Unavailable'
                        )}
                    </dd>
                </VisitFact>
            </dl>
        </section>
    );
}

function VisitFact({
    label,
    icon: Icon,
    attraction,
    children,
}: {
    label: string;
    icon: typeof MapPin;
    attraction: boolean;
    children: ReactNode;
}) {
    return (
        <div
            className={cn(
                attraction &&
                    'relative py-3 pl-12 text-sm leading-6 break-words last:pb-0',
            )}
        >
            <dt className="font-semibold text-stone-900">
                {attraction && (
                    <span className="absolute top-3 left-0 grid size-9 place-items-center rounded-xl bg-brand-50 text-brand-800">
                        <Icon className="size-4" aria-hidden="true" />
                    </span>
                )}
                {label}
            </dt>
            {children}
        </div>
    );
}
