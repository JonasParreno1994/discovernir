import { Link } from '@inertiajs/react';
import { ArrowRight, List, Map, Mountain, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import DestinationMap from '@/components/destination-map';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { index } from '@/routes/public/attractions';
import { index as mappedPlaces } from '@/routes/public/places';
import { business, destination as destinationPage } from '@/routes/tourism';
import {
    initialDestinationFilters,
    type Destination,
    type DestinationFilters,
    type ExplorerOptions,
} from '@/types/public-tourism';

type DestinationPage = {
    data: Destination[];
    meta: { total: number; last_page: number };
};

const emptyDestinations: Destination[] = [];
const fieldClass =
    'min-h-11 w-full rounded-lg border border-input bg-white px-3 text-sm text-stone-900';

export default function DestinationExplorer({
    heading,
    options,
    filters,
    onFilter,
    mapPage: fullMap = false,
    mapOnly = false,
}: {
    heading: string;
    options: ExplorerOptions;
    filters: DestinationFilters;
    onFilter: (filters: DestinationFilters) => void;
    mapPage?: boolean;
    mapOnly?: boolean;
}) {
    const mapPage = fullMap || mapOnly;
    const { provinces, lgus, categories, regionId } = options;
    const [view, setView] = useState<'list' | 'map'>(mapPage ? 'map' : 'list');
    const [mapFocus, setMapFocus] = useState<{ id: number } | null>(null);
    const [activePin, setActivePin] = useState<number | null>(null);
    const [request, setRequest] = useState(0);
    const [result, setResult] = useState<{
        key: string;
        page: DestinationPage | null;
    }>();
    const resultsHeading = useRef<HTMLHeadingElement>(null);
    const mapPanel = useRef<HTMLDivElement>(null);
    const search = filters.search.trim();
    const filterCount =
        Number(Boolean(filters.province)) +
        Number(Boolean(filters.lgu)) +
        filters.categories.length;
    const featuredOnly = !mapPage && !search && filterCount === 0;
    const url = (mapPage ? mappedPlaces : index).url({
        query: {
            region_id: regionId,
            province_id: filters.province || null,
            lgu_id: filters.lgu || null,
            categories: filters.categories,
            search: search || null,
            ...(featuredOnly ? { featured: 1 } : {}),
            page: filters.page,
            per_page: 24,
        },
    });
    const key = `${request}:${url}`;
    const current = result?.key === key ? result : undefined;
    const page = current?.page;
    const destinations = page?.data ?? emptyDestinations;
    const placesLabel = mapPage
        ? 'mapped place'
        : featuredOnly
          ? 'featured attraction'
          : 'attraction';
    const filterLabel =
        filterCount > 0 ? `Filters (${filterCount})` : 'Filters';

    useEffect(() => {
        const controller = new AbortController();
        const delay = window.setTimeout(
            () => {
                void fetch(url, {
                    signal: controller.signal,
                    headers: { Accept: 'application/json' },
                })
                    .then(async (response) => {
                        if (!response.ok)
                            throw new Error('Destination request failed');
                        const data = (await response.json()) as DestinationPage;
                        if (!controller.signal.aborted)
                            setResult({ key, page: data });
                    })
                    .catch(() => {
                        if (!controller.signal.aborted)
                            setResult({ key, page: null });
                    });
            },
            mapPage || search ? 250 : 0,
        );
        return () => {
            window.clearTimeout(delay);
            controller.abort();
        };
    }, [key, url, mapPage, search]);

    useEffect(() => {
        if (mapFocus) mapPanel.current?.focus();
    }, [mapFocus]);

    function changePage(next: number) {
        onFilter({ ...filters, page: next });
        resultsHeading.current?.focus();
    }

    function locate(destination: Destination) {
        setActivePin(destination.id);
        setView('map');
        setMapFocus({ id: destination.id });
    }

    if (mapOnly) {
        return (
            <section
                aria-label={heading}
                className="flex h-full min-h-0 flex-col gap-2"
            >
                <DestinationMap
                    destinations={destinations}
                    focus={null}
                    compact
                />
                {current && !page && (
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => setRequest(request + 1)}
                    >
                        Retry Map Pins
                    </Button>
                )}
                {page && (page.meta.last_page > 1 || filters.page > 1) && (
                    <nav
                        aria-label="Map pin pages"
                        className="flex flex-wrap items-center gap-2"
                    >
                        <Button
                            type="button"
                            variant="outline"
                            disabled={filters.page <= 1}
                            onClick={() =>
                                changePage(
                                    Math.min(
                                        filters.page - 1,
                                        page.meta.last_page,
                                    ),
                                )
                            }
                        >
                            Previous Pins
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={filters.page >= page.meta.last_page}
                            onClick={() => changePage(filters.page + 1)}
                        >
                            Next Pins
                        </Button>
                    </nav>
                )}
            </section>
        );
    }

    const filterFields = (
        <div
            className={cn(
                'grid gap-3 pb-3',
                !mapPage && 'sm:grid-cols-2 lg:grid-cols-1',
            )}
        >
            <label className="block space-y-1 text-sm font-medium text-stone-700">
                <span>Province</span>
                <select
                    className={cn(fieldClass, !mapPage && 'min-h-9')}
                    value={filters.province}
                    onChange={(event) =>
                        onFilter({
                            ...filters,
                            province: event.target.value,
                            lgu: '',
                            page: 1,
                        })
                    }
                >
                    <option value="">All Provinces</option>
                    {provinces.map((province) => (
                        <option key={province.id} value={province.id}>
                            {province.name}
                        </option>
                    ))}
                </select>
            </label>
            <label className="block space-y-1 text-sm font-medium text-stone-700">
                <span>City or Municipality</span>
                <select
                    className={cn(fieldClass, !mapPage && 'min-h-9')}
                    value={filters.lgu}
                    onChange={(event) =>
                        onFilter({
                            ...filters,
                            lgu: event.target.value,
                            page: 1,
                        })
                    }
                >
                    <option value="">All Cities and Municipalities</option>
                    {lgus
                        .filter(
                            (lgu) =>
                                !filters.province ||
                                String(lgu.province_id) === filters.province,
                        )
                        .map((lgu) => (
                            <option key={lgu.id} value={lgu.id}>
                                {lgu.name}
                            </option>
                        ))}
                </select>
            </label>
            {categories.length > 0 && (
                <fieldset
                    className={cn(!mapPage && 'sm:col-span-2 lg:col-span-1')}
                >
                    <legend className="text-sm font-medium text-stone-700">
                        Categories
                    </legend>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                        {categories.map(({ slug, name }) => {
                            const pressed = filters.categories.includes(slug);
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
                                    className={cn(
                                        'h-auto rounded-full px-3 font-medium whitespace-normal aria-pressed:border-brand-700 aria-pressed:bg-brand-700 aria-pressed:text-white',
                                        mapPage
                                            ? 'min-h-11'
                                            : 'min-h-9 px-2.5 text-xs',
                                    )}
                                    onClick={() =>
                                        onFilter({
                                            ...filters,
                                            page: 1,
                                            categories: pressed
                                                ? filters.categories.filter(
                                                      (item) => item !== slug,
                                                  )
                                                : [...filters.categories, slug],
                                        })
                                    }
                                >
                                    {name}
                                </Button>
                            );
                        })}
                        {filters.categories.length > 0 && (
                            <Button
                                type="button"
                                variant="ghost"
                                className={
                                    mapPage
                                        ? 'min-h-11'
                                        : 'min-h-9 px-2.5 text-xs'
                                }
                                onClick={() =>
                                    onFilter({
                                        ...filters,
                                        categories: [],
                                        page: 1,
                                    })
                                }
                            >
                                Clear Categories
                            </Button>
                        )}
                    </div>
                </fieldset>
            )}
        </div>
    );

    return (
        <section
            id={mapPage ? undefined : 'explore'}
            aria-label={mapPage ? heading : undefined}
            aria-labelledby={mapPage ? undefined : 'explore-heading'}
            className={cn(
                'scroll-mt-6',
                mapPage
                    ? 'flex h-full min-h-0 flex-col py-3 sm:py-4'
                    : 'mx-auto max-w-7xl px-6 pt-14 sm:pt-20',
            )}
        >
            {!mapPage && (
                <h2
                    id="explore-heading"
                    tabIndex={-1}
                    className="font-heading text-4xl font-bold tracking-tight text-brand-950 sm:text-5xl"
                >
                    {heading}
                </h2>
            )}
            <div
                className={cn(
                    'grid min-w-0 gap-4',
                    mapPage
                        ? 'min-h-0 flex-1 lg:grid-cols-[16rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]'
                        : 'mt-7 items-start lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-7',
                    mapPage &&
                        (view === 'map'
                            ? 'grid-rows-[auto_minmax(0,1fr)]'
                            : 'grid-rows-[minmax(0,1fr)]'),
                )}
            >
                {!mapPage && (
                    <aside
                        aria-label="Refine attractions"
                        className="rounded-2xl border border-border bg-brand-50/60 px-4 pt-4 pb-1"
                    >
                        <label className="mb-3 block space-y-1 text-sm font-medium text-stone-700">
                            <span>Search Destinations</span>
                            <input
                                type="search"
                                maxLength={100}
                                value={filters.search}
                                placeholder="Beach or waterfall"
                                className={cn(fieldClass, 'min-h-9')}
                                onChange={(event) =>
                                    onFilter({
                                        ...filters,
                                        search: event.target.value,
                                        page: 1,
                                    })
                                }
                            />
                        </label>
                        {filterFields}
                        {!featuredOnly && (
                            <div className="flex justify-end border-t border-border py-1">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="min-h-9 px-2.5 text-xs text-brand-950"
                                    onClick={() => {
                                        resultsHeading.current?.focus();
                                        onFilter(initialDestinationFilters);
                                    }}
                                >
                                    Reset
                                </Button>
                            </div>
                        )}
                    </aside>
                )}
                <aside
                    aria-label={
                        mapPage
                            ? 'Search and mapped places'
                            : 'Attraction results'
                    }
                    className={cn(
                        'min-w-0',
                        mapPage ? 'flex min-h-0 flex-col gap-3' : 'space-y-3',
                    )}
                >
                    {mapPage && (
                        <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-end gap-2 lg:grid-cols-1">
                            <label className="block space-y-1 text-sm font-medium text-stone-700">
                                <span>Search Places</span>
                                <span className="relative block">
                                    <Search
                                        aria-hidden="true"
                                        className="absolute top-3.5 left-3 size-4"
                                    />
                                    <input
                                        type="search"
                                        value={filters.search}
                                        maxLength={100}
                                        placeholder="Try a beach, town, or resort"
                                        className={cn(fieldClass, 'pl-9')}
                                        onChange={(event) =>
                                            onFilter({
                                                ...filters,
                                                search: event.target.value,
                                                page: 1,
                                            })
                                        }
                                    />
                                </span>
                            </label>
                            <Dialog>
                                <DialogTrigger asChild>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className="min-h-11 justify-self-start"
                                    >
                                        {filterLabel}
                                    </Button>
                                </DialogTrigger>
                                <DialogContent
                                    className="max-h-[calc(100dvh-2rem)] overflow-y-auto bg-white text-stone-900"
                                    aria-describedby={undefined}
                                >
                                    <DialogTitle>Filters</DialogTitle>
                                    {filterFields}
                                </DialogContent>
                            </Dialog>
                        </div>
                    )}

                    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
                        <div>
                            <h3
                                ref={resultsHeading}
                                id={
                                    mapPage
                                        ? 'mapped-places-heading'
                                        : 'attraction-results-heading'
                                }
                                tabIndex={-1}
                                className="text-lg font-semibold text-brand-950"
                            >
                                {mapPage ? 'Places' : 'Tourist Attractions'}
                            </h3>
                            <p
                                role="status"
                                className="text-sm break-words text-stone-600"
                            >
                                {!current
                                    ? 'Loading places…'
                                    : page
                                      ? `${page.meta.total} ${placesLabel}${page.meta.total === 1 ? '' : 's'}${search ? ` for “${search}”` : ''}`
                                      : 'Places are temporarily unavailable.'}
                            </p>
                        </div>
                        {mapPage && (
                            <div
                                role="group"
                                aria-label="Results View"
                                className="flex gap-1 rounded-xl border border-border bg-white p-1 lg:hidden"
                            >
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    aria-pressed={view === 'list'}
                                    onClick={() => setView('list')}
                                    className="min-h-11 text-brand-950 aria-pressed:bg-brand-100"
                                >
                                    <List aria-hidden="true" /> List
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    aria-pressed={view === 'map'}
                                    onClick={() => setView('map')}
                                    className="min-h-11 text-brand-950 aria-pressed:bg-brand-100"
                                >
                                    <Map aria-hidden="true" /> Map
                                </Button>
                            </div>
                        )}
                    </div>

                    <div
                        aria-busy={!current}
                        role="region"
                        aria-labelledby={
                            mapPage
                                ? 'mapped-places-heading'
                                : 'attraction-results-heading'
                        }
                        tabIndex={0}
                        className={cn(
                            mapPage &&
                                'min-h-0 flex-1 [scrollbar-gutter:stable] overflow-y-auto overscroll-y-contain pr-2',
                            mapPage && view === 'map' && 'hidden lg:block',
                            !mapPage &&
                                'max-h-[calc(3*var(--card-row)+2*var(--card-gap)+0.5rem)] [scrollbar-gutter:stable] overflow-y-auto overscroll-y-contain p-1 [--card-gap:1rem] [--card-row:18.5rem]',
                        )}
                    >
                        {current && !page && (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setRequest(request + 1)}
                            >
                                Try Again
                            </Button>
                        )}
                        {page && !destinations.length && (
                            <p className="rounded-2xl border border-dashed border-brand-200 bg-brand-50/60 p-5 text-sm text-stone-700">
                                {featuredOnly
                                    ? 'No featured attractions yet. Choose a location or category to browse published attractions.'
                                    : search || filterCount > 0
                                      ? 'Try a different search or selection.'
                                      : 'Published places will appear here.'}
                            </p>
                        )}
                        <ul
                            className={cn(
                                'grid sm:grid-cols-2',
                                mapPage
                                    ? 'gap-4 lg:grid-cols-1'
                                    : 'auto-rows-(--card-row) gap-(--card-gap) lg:grid-cols-4',
                            )}
                        >
                            {destinations.map((place) => {
                                const photo = place.photos[0];
                                const mediaClass = mapPage
                                    ? 'size-16 shrink-0 rounded-lg'
                                    : 'h-36 w-full';
                                const details = (
                                    place.kind === 'enterprise'
                                        ? business
                                        : destinationPage
                                )(place.slug);
                                const thumbnail = photo ? (
                                    <img
                                        src={photo.url}
                                        alt={photo.alt_text || ''}
                                        loading="lazy"
                                        className={cn(
                                            mediaClass,
                                            'bg-brand-50 object-cover',
                                            !mapPage &&
                                                'transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none',
                                        )}
                                    />
                                ) : (
                                    <div
                                        aria-hidden="true"
                                        className={cn(
                                            mediaClass,
                                            'grid shrink-0 place-items-center bg-brand-50 text-brand-500',
                                        )}
                                    >
                                        <Mountain
                                            className={
                                                mapPage ? 'size-7' : 'size-10'
                                            }
                                        />
                                    </div>
                                );

                                return (
                                    <li
                                        key={place.id}
                                        className={cn(
                                            'group min-w-0 overflow-hidden rounded-2xl border border-border bg-white transition-[border-color,box-shadow] hover:border-brand-300 hover:shadow-lift',
                                            mapPage
                                                ? 'flex items-start gap-3 p-3'
                                                : 'flex flex-col shadow-card',
                                            activePin === place.id &&
                                                'border-sun-500 hover:border-sun-500',
                                        )}
                                    >
                                        {!mapPage && photo ? (
                                            <Link
                                                href={details}
                                                tabIndex={-1}
                                                aria-hidden="true"
                                                className="block shrink-0 overflow-hidden"
                                            >
                                                {thumbnail}
                                            </Link>
                                        ) : (
                                            thumbnail
                                        )}
                                        <div
                                            className={cn(
                                                'min-w-0',
                                                !mapPage &&
                                                    'flex grow flex-col px-4 pt-3 pb-2',
                                            )}
                                        >
                                            {mapPage &&
                                            place.latitude != null &&
                                            place.longitude != null ? (
                                                <button
                                                    type="button"
                                                    title="Show on map"
                                                    aria-label={`Show ${place.title} on map`}
                                                    onClick={() =>
                                                        locate(place)
                                                    }
                                                    className="block min-h-11 text-left font-semibold break-words text-brand-950 hover:underline"
                                                >
                                                    {place.title}
                                                </button>
                                            ) : (
                                                <h4
                                                    className={cn(
                                                        'font-semibold break-words text-brand-950',
                                                        !mapPage &&
                                                            'line-clamp-2 leading-snug',
                                                    )}
                                                >
                                                    <Link
                                                        href={details}
                                                        className="hover:underline"
                                                    >
                                                        {place.title}
                                                    </Link>
                                                </h4>
                                            )}
                                            <p
                                                className={cn(
                                                    'text-sm text-stone-600',
                                                    !mapPage && 'line-clamp-1',
                                                )}
                                            >
                                                {place.lgu.name}
                                            </p>
                                            {!mapPage && place.category && (
                                                <p className="mt-0.5 line-clamp-1 text-xs font-medium text-sun-700">
                                                    {place.category.name}
                                                </p>
                                            )}
                                            <Link
                                                href={details}
                                                aria-label={`View Details for ${place.title}`}
                                                className={cn(
                                                    'inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-700 underline-offset-4 hover:underline',
                                                    !mapPage &&
                                                        'mt-auto min-h-9',
                                                )}
                                            >
                                                View Details
                                                <ArrowRight
                                                    aria-hidden="true"
                                                    className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none"
                                                />
                                            </Link>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>

                    {page && (page.meta.last_page > 1 || filters.page > 1) && (
                        <nav
                            aria-label="Destination Results Pages"
                            className="flex shrink-0 flex-wrap items-center gap-2"
                        >
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={filters.page <= 1}
                                onClick={() =>
                                    changePage(
                                        Math.min(
                                            filters.page - 1,
                                            page.meta.last_page,
                                        ),
                                    )
                                }
                            >
                                Previous
                            </Button>
                            <span className="text-sm text-stone-700">
                                Page {filters.page} of {page.meta.last_page}
                            </span>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={filters.page >= page.meta.last_page}
                                onClick={() => changePage(filters.page + 1)}
                            >
                                Next
                            </Button>
                        </nav>
                    )}
                </aside>
                {mapPage && (
                    <div
                        ref={mapPanel}
                        tabIndex={-1}
                        className={cn(
                            'flex min-h-0 min-w-0 flex-col',
                            view === 'list' && 'hidden lg:flex',
                        )}
                    >
                        <DestinationMap
                            destinations={destinations}
                            focus={mapFocus}
                            onSelect={setActivePin}
                        />
                        {current && !page && (
                            <Button
                                type="button"
                                variant="outline"
                                className="mt-3 lg:hidden"
                                onClick={() => setRequest(request + 1)}
                            >
                                Try Again
                            </Button>
                        )}
                    </div>
                )}
            </div>
        </section>
    );
}
