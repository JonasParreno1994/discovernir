import { Link } from '@inertiajs/react';
import { ArrowRight, Map, MapPin, Mountain, Search, X } from 'lucide-react';
import { useRef } from 'react';
import CategoryIcon from '@/components/category-icon';
import { Button } from '@/components/ui/button';
import { useDestinations } from '@/hooks/use-destinations';
import { index } from '@/routes/public/attractions';
import { destination, map as interactiveMap } from '@/routes/tourism';
import {
    initialDestinationFilters,
    type Destination,
    type DestinationFilters,
    type ExplorerOptions,
} from '@/types/public-tourism';

const pageSize = 12;
const fieldClass =
    'h-11 w-full rounded-lg border border-input bg-white px-3 text-sm text-stone-900';
const gridClass =
    'grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4';

function AttractionCard({ place }: { place: Destination }) {
    const photo = place.photos[0];

    return (
        <li className="group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-white transition-[border-color,box-shadow] focus-within:ring-2 focus-within:ring-ring hover:border-brand-300 hover:shadow-lift">
            <div className="relative aspect-[4/3] overflow-hidden bg-brand-50">
                {photo ? (
                    <img
                        src={photo.url}
                        alt={photo.alt_text || ''}
                        loading="lazy"
                        className="size-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none"
                    />
                ) : (
                    <div
                        aria-hidden="true"
                        className="grid size-full place-items-center text-brand-400"
                    >
                        <Mountain className="size-14" strokeWidth={1.25} />
                    </div>
                )}
                {place.category && (
                    <p className="absolute bottom-2 left-2 max-w-[calc(100%-1rem)] truncate rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-sun-700 shadow-sm sm:bottom-3 sm:left-3 sm:max-w-[calc(100%-1.5rem)] sm:px-3">
                        {place.category.name}
                    </p>
                )}
            </div>
            <div className="flex grow flex-col p-3 sm:p-4">
                <h3 className="leading-snug font-semibold break-words text-brand-950 sm:text-lg">
                    <Link
                        href={destination(place.slug)}
                        className="outline-none after:absolute after:inset-0"
                    >
                        {place.title}
                    </Link>
                </h3>
                <p className="mt-1.5 flex items-start gap-1.5 text-sm text-stone-600">
                    <MapPin
                        aria-hidden="true"
                        className="mt-0.5 size-4 shrink-0 text-brand-600"
                    />
                    <span className="min-w-0 wrap-anywhere">
                        {place.lgu.name}
                    </span>
                </p>
                <span
                    aria-hidden="true"
                    className="mt-auto hidden items-center gap-1 pt-4 text-sm font-semibold text-brand-700 sm:inline-flex"
                >
                    View Details
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-1 motion-reduce:transform-none" />
                </span>
            </div>
        </li>
    );
}

function LoadingCards() {
    return (
        <div aria-hidden="true" className={gridClass}>
            {Array.from({ length: 4 }, (_, card) => (
                <div
                    key={card}
                    className="animate-pulse overflow-hidden rounded-2xl border border-border motion-reduce:animate-none"
                >
                    <div className="aspect-[4/3] bg-brand-100" />
                    <div className="space-y-3 p-4">
                        <div className="h-5 w-3/4 rounded bg-brand-100" />
                        <div className="h-4 w-1/2 rounded bg-brand-50" />
                    </div>
                </div>
            ))}
        </div>
    );
}

export default function AttractionBrowser({
    heading,
    options,
    filters,
    onFilter,
}: {
    heading: string;
    options: ExplorerOptions;
    filters: DestinationFilters;
    onFilter: (filters: DestinationFilters) => void;
}) {
    const { provinces, lgus, categories, regionId } = options;
    const title = useRef<HTMLHeadingElement>(null);
    const search = filters.search.trim();
    const unfiltered =
        !search &&
        !filters.province &&
        !filters.lgu &&
        filters.categories.length === 0;
    const query = {
        region_id: regionId,
        province_id: filters.province || null,
        lgu_id: filters.lgu || null,
        categories: filters.categories,
        search: search || null,
        page: filters.page,
        per_page: pageSize,
    };
    const everything = index.url({ query });
    const { result, retry } = useDestinations(
        unfiltered
            ? index.url({ query: { ...query, featured: 1 } })
            : everything,
        {
            delay: search ? 250 : 0,
            // Show every published attraction until LGUs feature some.
            fallbackUrl: unfiltered ? everything : undefined,
        },
    );
    const page = result?.page;
    const total = page?.meta.total ?? 0;
    const nothingPublished = unfiltered && page != null && total === 0;
    const label =
        unfiltered && !result?.usedFallback
            ? 'featured attraction'
            : 'attraction';

    function change(next: Partial<DestinationFilters>) {
        onFilter({ ...filters, page: 1, ...next });
    }

    function reset() {
        title.current?.focus();
        onFilter(initialDestinationFilters);
    }

    function changePage(next: number) {
        onFilter({ ...filters, page: next });
        title.current?.scrollIntoView();
        title.current?.focus({ preventScroll: true });
    }

    return (
        <section
            id="explore"
            aria-labelledby="explore-heading"
            className="mx-auto max-w-7xl px-6 pt-16 sm:pt-24"
        >
            <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
                <h2
                    id="explore-heading"
                    ref={title}
                    tabIndex={-1}
                    className="scroll-mt-24 font-heading text-4xl font-bold tracking-tight text-brand-950 outline-none sm:text-5xl"
                >
                    {heading}
                </h2>
                <p role="status" className="text-stone-600">
                    {!result
                        ? 'Loading places…'
                        : !page
                          ? 'Places are temporarily unavailable.'
                          : nothingPublished
                            ? ''
                            : `${total} ${label}${total === 1 ? '' : 's'}${search ? ` for “${search}”` : ''}`}
                </p>
            </div>

            {!nothingPublished && (
                <div
                    role="search"
                    aria-label="Refine attractions"
                    className="mt-8 rounded-2xl bg-brand-50 p-4 sm:p-5"
                >
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)]">
                        <label className="grid gap-1.5 text-sm font-medium text-brand-950 sm:col-span-2 lg:col-span-1">
                            <span>Search Destinations</span>
                            <span className="relative block">
                                <Search
                                    aria-hidden="true"
                                    className="pointer-events-none absolute top-3.5 left-3.5 size-4 text-brand-600"
                                />
                                <input
                                    type="search"
                                    maxLength={100}
                                    value={filters.search}
                                    placeholder="Try a beach, town, or waterfall"
                                    className={`${fieldClass} pl-10`}
                                    onChange={(event) =>
                                        change({ search: event.target.value })
                                    }
                                />
                            </span>
                        </label>
                        <label className="grid gap-1.5 text-sm font-medium text-brand-950">
                            <span>Province</span>
                            <select
                                className={fieldClass}
                                value={filters.province}
                                onChange={(event) =>
                                    change({
                                        province: event.target.value,
                                        lgu: '',
                                    })
                                }
                            >
                                <option value="">All Provinces</option>
                                {provinces.map((province) => (
                                    <option
                                        key={province.id}
                                        value={province.id}
                                    >
                                        {province.name}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="grid gap-1.5 text-sm font-medium text-brand-950">
                            <span>City or Municipality</span>
                            <select
                                className={fieldClass}
                                value={filters.lgu}
                                onChange={(event) =>
                                    change({ lgu: event.target.value })
                                }
                            >
                                <option value="">
                                    All Cities and Municipalities
                                </option>
                                {lgus
                                    .filter(
                                        (lgu) =>
                                            !filters.province ||
                                            String(lgu.province_id) ===
                                                filters.province,
                                    )
                                    .map((lgu) => (
                                        <option key={lgu.id} value={lgu.id}>
                                            {lgu.name}
                                        </option>
                                    ))}
                            </select>
                        </label>
                    </div>
                    {(categories.length > 0 || !unfiltered) && (
                        <div className="mt-4 flex flex-wrap items-center gap-2">
                            <div
                                role="group"
                                aria-label="Categories"
                                className="contents"
                            >
                                {categories.map(({ slug, name }) => {
                                    const pressed =
                                        filters.categories.includes(slug);
                                    return (
                                        <Button
                                            key={slug}
                                            type="button"
                                            variant="outline"
                                            aria-pressed={pressed}
                                            disabled={
                                                !pressed &&
                                                filters.categories.length >= 50
                                            }
                                            className="h-auto min-h-11 rounded-full font-medium whitespace-normal aria-pressed:border-brand-700 aria-pressed:bg-brand-700 aria-pressed:text-white"
                                            onClick={() =>
                                                change({
                                                    categories: pressed
                                                        ? filters.categories.filter(
                                                              (item) =>
                                                                  item !== slug,
                                                          )
                                                        : [
                                                              ...filters.categories,
                                                              slug,
                                                          ],
                                                })
                                            }
                                        >
                                            <CategoryIcon slug={slug} />
                                            {name}
                                        </Button>
                                    );
                                })}
                            </div>
                            {!unfiltered && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="min-h-11 text-brand-900 sm:ml-auto"
                                    onClick={reset}
                                >
                                    <X aria-hidden="true" /> Clear Filters
                                </Button>
                            )}
                        </div>
                    )}
                </div>
            )}

            <div aria-busy={!result} className="mt-6">
                {!result && <LoadingCards />}
                {result && !page && (
                    <div className="rounded-2xl bg-brand-50 p-8 text-center">
                        <p className="text-stone-700">
                            The list of attractions could not be loaded.
                        </p>
                        <Button
                            type="button"
                            variant="outline"
                            className="mt-4"
                            onClick={retry}
                        >
                            Try Again
                        </Button>
                    </div>
                )}
                {nothingPublished && (
                    <div className="grid items-center gap-x-10 gap-y-6 rounded-3xl bg-sun-50 p-7 sm:p-10 lg:grid-cols-[auto_minmax(0,1fr)_auto]">
                        <span
                            aria-hidden="true"
                            className="grid size-20 place-items-center rounded-3xl bg-sun-100 text-sun-700"
                        >
                            <Mountain className="size-10" strokeWidth={1.5} />
                        </span>
                        <div>
                            <p className="font-heading text-2xl font-bold tracking-tight text-brand-950">
                                Attractions will appear here
                            </p>
                            <p className="mt-2 max-w-prose leading-relaxed text-stone-700">
                                Local tourism offices add them as they publish.
                                Meanwhile, look around by city or municipality.
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-3">
                            <Button asChild variant="highlight" size="lg">
                                <a href="#places">
                                    Browse Places{' '}
                                    <ArrowRight aria-hidden="true" />
                                </a>
                            </Button>
                            <Button asChild variant="outline" size="lg">
                                <Link href={interactiveMap()}>
                                    <Map aria-hidden="true" /> Open Map
                                </Link>
                            </Button>
                        </div>
                    </div>
                )}
                {page && total === 0 && !unfiltered && (
                    <div className="rounded-2xl border border-dashed border-brand-200 p-8 text-center">
                        <p className="font-semibold text-brand-950">
                            No attractions match yet
                        </p>
                        <p className="mt-1 text-sm text-stone-600">
                            Try another search, place, or category.
                        </p>
                        <Button
                            type="button"
                            variant="outline"
                            className="mt-4"
                            onClick={reset}
                        >
                            Clear Filters
                        </Button>
                    </div>
                )}
                {page && page.data.length > 0 && (
                    <ul className={gridClass}>
                        {page.data.map((place) => (
                            <AttractionCard key={place.id} place={place} />
                        ))}
                    </ul>
                )}
            </div>

            {page && (page.meta.last_page > 1 || filters.page > 1) && (
                <nav
                    aria-label="Destination Results Pages"
                    className="mt-8 flex flex-wrap items-center justify-center gap-4"
                >
                    <Button
                        type="button"
                        variant="outline"
                        disabled={filters.page <= 1}
                        onClick={() =>
                            changePage(
                                Math.min(filters.page - 1, page.meta.last_page),
                            )
                        }
                    >
                        Previous
                    </Button>
                    <span className="text-sm text-stone-700 tabular-nums">
                        Page {filters.page} of {page.meta.last_page}
                    </span>
                    <Button
                        type="button"
                        variant="outline"
                        disabled={filters.page >= page.meta.last_page}
                        onClick={() => changePage(filters.page + 1)}
                    >
                        Next
                    </Button>
                </nav>
            )}
        </section>
    );
}
