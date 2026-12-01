import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, ArrowUpRight, MapPin, Mountain } from 'lucide-react';
import type { ReactNode } from 'react';
import LandingHeroCarousel from '@/components/landing-hero-carousel';
import { Pager } from '@/components/registry-ui';
import { TourismEntrySchedule } from '@/components/tourism-entry-schedule';
import ExploreAddressForm from '@/components/explore-address-form';
import PublicLayout from '@/layouts/public-layout';
import { home } from '@/routes';
import { destination } from '@/routes/tourism';
import type { TourismEntry } from '@/types/lgu-tourism';
import type { Destination, ExplorerOptions } from '@/types/public-tourism';
import type { Paginated } from '@/types/tenancy';

type Geography = Pick<ExplorerOptions, 'provinces' | 'lgus'>;
type AddressSelection = {
    selectedProvince: number | null;
    selectedLgu: Geography['lgus'][number] | null;
};
type CardPhoto = { url: string; alt_text: string };
type GalleryPhoto = { id: number; caption: string; url: string };
type Results = {
    attractions: Paginated<Destination>;
    enterprises: Paginated<{
        id: number;
        title: string;
        address: string;
        profile_url: string;
        listing: Destination | null;
        cover: CardPhoto | null;
    }>;
    activities: Paginated<TourismEntry>;
    products: Paginated<TourismEntry>;
};

function ResultSection<T extends { id: number }>({
    id,
    title,
    entries,
    empty,
    render,
}: {
    id?: string;
    title: string;
    entries: Paginated<T>;
    empty: string;
    render: (entry: T) => ReactNode;
}) {
    return (
        <section id={id} className="border-t border-border pt-9">
            <h3 className="font-heading text-2xl font-bold tracking-tight text-brand-950 sm:text-3xl">
                {title}
            </h3>
            {entries.data.length ? (
                <ul className="mt-4 grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {entries.data.map((entry) => (
                        <li
                            key={entry.id}
                            className="relative min-w-0 overflow-hidden rounded-2xl border border-border bg-white shadow-card transition-[border-color,box-shadow] focus-within:ring-2 focus-within:ring-brand-700 hover:border-brand-300 hover:shadow-lift"
                        >
                            {render(entry)}
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="mt-3 text-sm text-stone-600">
                    {entries.total ? 'No results on this page.' : empty}
                </p>
            )}
            {(entries.last_page > 1 || entries.current_page > 1) && (
                <Pager
                    data={entries}
                    label={`${title} pagination`}
                    preserveScroll
                />
            )}
        </section>
    );
}

function LguPhotoGallery({ photos }: { photos: GalleryPhoto[] }) {
    if (photos.length === 0) return null;

    return (
        <section
            aria-labelledby="lgu-gallery-heading"
            className="border-t border-stone-200 pt-7"
        >
            <h2
                id="lgu-gallery-heading"
                className="font-heading text-2xl font-bold tracking-tight text-brand-950"
            >
                Photo Gallery
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {photos.map((photo) => (
                    <figure
                        key={photo.id}
                        className="overflow-hidden rounded-2xl border border-border bg-white shadow-card"
                    >
                        <img
                            src={photo.url}
                            alt=""
                            loading="lazy"
                            className="aspect-video w-full object-cover"
                        />
                        <figcaption className="px-4 py-3 text-sm wrap-anywhere text-stone-700">
                            {photo.caption}
                        </figcaption>
                    </figure>
                ))}
            </div>
        </section>
    );
}

function CardImage({ photo }: { photo: CardPhoto }) {
    return (
        <img
            src={photo.url}
            alt={photo.alt_text}
            loading="lazy"
            className="aspect-video w-full bg-brand-50 object-cover"
        />
    );
}

function AccommodationPlaceholder() {
    return (
        <div className="relative">
            <img
                src="/accommodations-placeholder.webp"
                alt=""
                loading="lazy"
                width={800}
                height={450}
                className="aspect-video w-full object-cover"
            />
            <span className="absolute right-2 bottom-2 rounded bg-black/75 px-2 py-1 text-xs text-white">
                Illustrative image
            </span>
        </div>
    );
}

function PlaceCard({
    place,
    detailsUrl,
    cover,
}: {
    place: Pick<
        Destination,
        | 'kind'
        | 'title'
        | 'photos'
        | 'category'
        | 'address'
        | 'barangay_name'
        | 'description'
    >;
    detailsUrl: string;
    cover?: CardPhoto | null;
}) {
    const photo = cover ?? place.photos[0];
    const enterprise = place.kind === 'enterprise';

    return (
        <>
            {photo ? (
                <CardImage photo={photo} />
            ) : enterprise ? (
                <AccommodationPlaceholder />
            ) : (
                <div
                    className="grid aspect-video place-items-center bg-brand-50 text-brand-500"
                    aria-hidden="true"
                >
                    <Mountain className="size-10" />
                </div>
            )}
            <div className="space-y-2 p-4">
                {place.category && (
                    <p className="text-xs font-semibold text-sun-700">
                        {place.category.name}
                    </p>
                )}
                <h4 className="text-lg font-semibold wrap-anywhere text-brand-950">
                    <Link
                        href={detailsUrl}
                        className="inline-flex items-baseline gap-1 after:absolute after:inset-0 hover:underline"
                    >
                        {place.title}
                        <ArrowUpRight
                            className="size-4 shrink-0"
                            aria-hidden="true"
                        />
                    </Link>
                </h4>
                {(place.address || place.barangay_name) && (
                    <p className="text-sm wrap-anywhere text-stone-600">
                        {place.address || place.barangay_name}
                    </p>
                )}
                {place.description && (
                    <p className="line-clamp-3 text-sm wrap-anywhere text-stone-700">
                        {place.description}
                    </p>
                )}
            </div>
        </>
    );
}

function EntryCard({ entry }: { entry: TourismEntry }) {
    return (
        <div className="space-y-2 p-4 text-brand-950">
            {entry.kind !== 'product' && (
                <p className="text-xs font-semibold text-sun-700">
                    {entry.kindLabel}
                </p>
            )}
            <h4 className="text-lg font-semibold wrap-anywhere">
                {entry.title}
            </h4>
            <TourismEntrySchedule entry={entry} />
            {entry.location && (
                <p className="flex items-start gap-1.5 text-sm wrap-anywhere text-stone-600">
                    <MapPin
                        className="mt-0.5 size-4 shrink-0"
                        aria-hidden="true"
                    />
                    {entry.location}
                </p>
            )}
            {entry.description && (
                <p className="text-sm wrap-anywhere whitespace-pre-line text-stone-700">
                    {entry.description}
                </p>
            )}
        </div>
    );
}

export default function ExploreByAddress({
    provinces,
    lgus,
    selectedProvince,
    selectedLgu,
    results,
    photos,
}: Geography &
    AddressSelection & {
        results: Results | null;
        photos: GalleryPhoto[];
    }) {
    const provinceName = provinces.find(
        (province) => province.id === selectedLgu?.province_id,
    )?.name;

    return (
        <PublicLayout
            pageTitle={selectedLgu ? undefined : 'Explore by Address'}
            fullWidthMain={!!selectedLgu}
            navigation={
                <Link
                    href={home()}
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-medium text-brand-950 hover:bg-brand-50 sm:justify-self-end"
                >
                    <ArrowLeft aria-hidden="true" className="size-4" /> Home
                </Link>
            }
        >
            <Head
                title={
                    selectedLgu
                        ? `${selectedLgu.name} Tourism`
                        : 'Explore by Address'
                }
            />
            {!selectedLgu && (
                <div className="space-y-4 py-8 sm:py-12">
                    <p className="max-w-xl text-sm leading-relaxed text-stone-700">
                        Choose a city or municipality to discover its tourist
                        attractions, accommodations, activities, and local
                        products.
                    </p>
                    <ExploreAddressForm
                        key={selectedProvince}
                        {...{ provinces, lgus, selectedProvince, selectedLgu }}
                    />
                </div>
            )}
            {selectedLgu && photos.length > 0 && (
                <LandingHeroCarousel
                    key={selectedLgu.id}
                    photos={photos.map(({ url, caption }) => ({
                        url,
                        alt: caption,
                    }))}
                    sectionId="lgu-gallery-highlights"
                    labelledBy="lgu-title"
                >
                    {provinceName && (
                        <p className="mb-3 text-sm font-semibold text-white/95 sm:text-base">
                            {provinceName}
                        </p>
                    )}
                    <h1
                        id="lgu-title"
                        className="max-w-3xl font-heading text-5xl leading-[1.02] font-bold tracking-tight break-words sm:text-7xl lg:text-8xl"
                    >
                        {selectedLgu.name}
                    </h1>
                </LandingHeroCarousel>
            )}
            {selectedLgu && results && (
                <div className="mx-auto max-w-7xl space-y-10 px-6 py-8 sm:py-12">
                    {photos.length === 0 && (
                        <div>
                            {provinceName && (
                                <p className="text-sm font-medium text-stone-600">
                                    {provinceName}
                                </p>
                            )}
                            <h1 className="mt-1 font-heading text-4xl font-bold tracking-tight text-brand-950 sm:text-5xl">
                                {selectedLgu.name}
                            </h1>
                        </div>
                    )}
                    <ResultSection
                        title="Tourist Attractions"
                        entries={results.attractions}
                        empty="No published attractions for this location."
                        render={(place) => (
                            <PlaceCard
                                place={place}
                                detailsUrl={destination.url(place.slug)}
                            />
                        )}
                    />
                    <ResultSection
                        id="accommodations"
                        title="Accommodations"
                        entries={results.enterprises}
                        empty="No registered accommodations for this location."
                        render={(entry) => (
                            <PlaceCard
                                place={
                                    entry.listing ?? {
                                        kind: 'enterprise',
                                        title: entry.title,
                                        address: entry.address,
                                        photos: [],
                                    }
                                }
                                detailsUrl={entry.profile_url}
                                cover={entry.cover}
                            />
                        )}
                    />
                    <ResultSection
                        title="Activities, Fiestas, Festivals & Events"
                        entries={results.activities}
                        empty="No public calendar entries for this location."
                        render={(entry) => <EntryCard entry={entry} />}
                    />
                    <ResultSection
                        title="Local Products"
                        entries={results.products}
                        empty="No public local products for this location."
                        render={(entry) => <EntryCard entry={entry} />}
                    />
                    <LguPhotoGallery photos={photos} />
                </div>
            )}
        </PublicLayout>
    );
}
