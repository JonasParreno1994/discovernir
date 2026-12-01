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
import { useDestinations } from '@/hooks/use-destinations';
import { cn } from '@/lib/utils';
import { index as mappedPlaces } from '@/routes/public/places';
import { business, destination as destinationPage } from '@/routes/tourism';
import {
    type Destination,
    type DestinationFilters,
    type ExplorerOptions,
} from '@/types/public-tourism';

const emptyDestinations: Destination[] = [];
const fieldClass =
    'min-h-11 w-full rounded-lg border border-input bg-white px-3 text-sm text-stone-900';

export default function DestinationExplorer({
    heading,
    options,
    filters,
    onFilter,
    mapOnly = false,
}: {
    heading: string;
    options: ExplorerOptions;
    filters: DestinationFilters;
    onFilter: (filters: DestinationFilters) => void;
    mapOnly?: boolean;
}) {
    const { provinces, lgus, categories, regionId } = options;
    const [view, setView] = useState<'list' | 'map'>('map');
    const [mapFocus, setMapFocus] = useState<{ id: number } | null>(null);
    const [activePin, setActivePin] = useState<number | null>(null);
    const resultsHeading = useRef<HTMLHeadingElement>(null);
    const mapPanel = useRef<HTMLDivElement>(null);
    const search = filters.search.trim();
    const filterCount =
        Number(Boolean(filters.province)) +
        Number(Boolean(filters.lgu)) +
        filters.categories.length;
    const url = mappedPlaces.url({
        query: {
            region_id: regionId,
            province_id: filters.province || null,
            lgu_id: filters.lgu || null,
            categories: filters.categories,
            search: search || null,
            page: filters.page,
            per_page: 24,
        },
    });
    const { result: current, retry } = useDestinations(url, { delay: 250 });
    const page = current?.page;
    const destinations = page?.data ?? emptyDestinations;
    const filterLabel =
        filterCount > 0 ? `Filters (${filterCount})` : 'Filters';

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
                    <Button type="button" variant="outline" onClick={retry}>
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
        <div className="grid gap-3 pb-3">
            <label className="block space-y-1 text-sm font-medium text-stone-700">
                <span>Province</span>
                <select
                    className={fieldClass}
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
                    className={fieldClass}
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
                <fieldset>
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
                                    className="h-auto min-h-11 rounded-full px-3 font-medium whitespace-normal aria-pressed:border-brand-700 aria-pressed:bg-brand-700 aria-pressed:text-white"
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
                                className="min-h-11"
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
            aria-label={heading}
            className="flex h-full min-h-0 flex-col py-3 sm:py-4"
        >
            <div
                className={cn(
                    'grid min-h-0 min-w-0 flex-1 gap-4 lg:grid-cols-[16rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]',
                    view === 'map'
                        ? 'grid-rows-[auto_minmax(0,1fr)]'
                        : 'grid-rows-[minmax(0,1fr)]',
                )}
            >
                <aside
                    aria-label="Search and mapped places"
                    className="flex min-h-0 min-w-0 flex-col gap-3"
                >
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

                    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
                        <div>
                            <h3
                                ref={resultsHeading}
                                id="mapped-places-heading"
                                tabIndex={-1}
                                className="text-lg font-semibold text-brand-950"
                            >
                                Places
                            </h3>
                            <p
                                role="status"
                                className="text-sm break-words text-stone-600"
                            >
                                {!current
                                    ? 'Loading places…'
                                    : page
                                      ? `${page.meta.total} mapped place${page.meta.total === 1 ? '' : 's'}${search ? ` for “${search}”` : ''}`
                                      : 'Places are temporarily unavailable.'}
                            </p>
                        </div>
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
                    </div>

                    <div
                        aria-busy={!current}
                        role="region"
                        aria-labelledby="mapped-places-heading"
                        tabIndex={0}
                        className={cn(
                            'min-h-0 flex-1 [scrollbar-gutter:stable] overflow-y-auto overscroll-y-contain pr-2',
                            view === 'map' && 'hidden lg:block',
                        )}
                    >
                        {current && !page && (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={retry}
                            >
                                Try Again
                            </Button>
                        )}
                        {page && !destinations.length && (
                            <p className="rounded-2xl border border-dashed border-brand-200 bg-brand-50/60 p-5 text-sm text-stone-700">
                                {search || filterCount > 0
                                    ? 'Try a different search or selection.'
                                    : 'Published places will appear here.'}
                            </p>
                        )}
                        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                            {destinations.map((place) => {
                                const photo = place.photos[0];
                                const mediaClass =
                                    'size-16 shrink-0 rounded-lg';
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
                                        <Mountain className="size-7" />
                                    </div>
                                );

                                return (
                                    <li
                                        key={place.id}
                                        className={cn(
                                            'group flex min-w-0 items-start gap-3 overflow-hidden rounded-2xl border border-border bg-white p-3 transition-[border-color,box-shadow] hover:border-brand-300 hover:shadow-lift',
                                            activePin === place.id &&
                                                'border-sun-500 hover:border-sun-500',
                                        )}
                                    >
                                        {thumbnail}
                                        <div className="min-w-0">
                                            {place.latitude != null &&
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
                                                <h4 className="font-semibold break-words text-brand-950">
                                                    <Link
                                                        href={details}
                                                        className="hover:underline"
                                                    >
                                                        {place.title}
                                                    </Link>
                                                </h4>
                                            )}
                                            <p className="text-sm text-stone-600">
                                                {place.lgu.name}
                                            </p>
                                            <Link
                                                href={details}
                                                aria-label={`View Details for ${place.title}`}
                                                className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-700 underline-offset-4 hover:underline"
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
                            onClick={retry}
                        >
                            Try Again
                        </Button>
                    )}
                </div>
            </div>
        </section>
    );
}
