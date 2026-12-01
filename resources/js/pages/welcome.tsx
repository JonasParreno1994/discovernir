import { Head, Link, usePage, useRemember } from '@inertiajs/react';
import { ArrowDown, ChevronDown, Map, Menu, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import DestinationExplorer from '@/components/destination-explorer';
import AttractionBrowser from '@/components/landing/attraction-browser';
import RegionAtlas from '@/components/landing/region-atlas';
import TourismPartners from '@/components/landing/tourism-partners';
import TravelPass from '@/components/landing/travel-pass';
import TripFinder from '@/components/landing/trip-finder';
import LandingHeroCarousel from '@/components/landing-hero-carousel';
import TouristRegistrationDialog from '@/components/tourist-registration-dialog';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useActiveSection } from '@/hooks/use-active-section';
import { useHashPosition } from '@/hooks/use-hash-position';
import PublicLayout from '@/layouts/public-layout';
import { cn } from '@/lib/utils';
import { index as touristAccount } from '@/routes/tourist';
import { map as interactiveMap } from '@/routes/tourism';
import type { LandingPageDisplay } from '@/types/landing-page';
import {
    initialDestinationFilters,
    type ExplorerOptions,
} from '@/types/public-tourism';

const sections = ['home', 'explore', 'places', 'history', 'tourism-partners'];

const navClass =
    'relative inline-flex min-h-11 items-center gap-1 rounded-lg px-3 transition-colors hover:bg-brand-50 hover:text-brand-700 aria-[current]:font-semibold aria-[current]:text-brand-700 lg:after:absolute lg:after:inset-x-3 lg:after:bottom-1 lg:after:h-0.5 lg:after:origin-left lg:after:scale-x-0 lg:after:rounded-full lg:after:bg-sun-500 lg:after:transition-transform lg:aria-[current]:after:scale-x-100';

function scrollToSection(id: string) {
    const section = document.getElementById(id);
    section?.scrollIntoView();
    section
        ?.querySelector<HTMLElement>('h2[tabindex]')
        ?.focus({ preventScroll: true });
}

export default function Welcome(options: ExplorerOptions) {
    const { auth, display, tenancy } = usePage<{
        display: LandingPageDisplay;
    }>().props;
    const { content } = display;
    const [filters, setFilters] = useRemember(
        initialDestinationFilters,
        'homepage-destination-filters',
    );
    const [mapPage, setMapPage] = useRemember(1, 'homepage-map-page');
    const [menuOpen, setMenuOpen] = useState(false);
    const menuButton = useRef<HTMLButtonElement>(null);
    // Focus moves to the chosen section once its menu has closed.
    const chosenSection = useRef<string | null>(null);
    const active = useActiveSection(sections);
    useHashPosition();
    const closeMenu = () => setMenuOpen(false);

    useEffect(() => {
        if (!menuOpen) return;
        function onKeyDown(event: KeyboardEvent) {
            if (event.key !== 'Escape' || event.defaultPrevented) return;
            setMenuOpen(false);
            menuButton.current?.focus();
        }
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [menuOpen]);

    const navLink = (id: string, label: string, href = `#${id}`) => (
        <a
            href={href}
            aria-current={active === id ? 'location' : undefined}
            onClick={closeMenu}
            className={navClass}
        >
            {label}
        </a>
    );
    const aboutLink = (id: string, label: string) => (
        <DropdownMenuItem
            asChild
            onSelect={() => {
                chosenSection.current = id;
                closeMenu();
            }}
        >
            <a href={`#${id}`} className="min-h-10 cursor-pointer">
                {label}
            </a>
        </DropdownMenuItem>
    );

    return (
        <PublicLayout
            fullWidthMain
            navigation={
                <>
                    <button
                        ref={menuButton}
                        type="button"
                        aria-expanded={menuOpen}
                        aria-controls="public-menu"
                        aria-label={menuOpen ? 'Close Menu' : 'Open Menu'}
                        className="inline-grid size-11 shrink-0 place-items-center rounded-lg border border-input text-brand-900 hover:bg-brand-50 lg:hidden"
                        onClick={() => setMenuOpen(!menuOpen)}
                    >
                        {menuOpen ? (
                            <X aria-hidden="true" className="size-5" />
                        ) : (
                            <Menu aria-hidden="true" className="size-5" />
                        )}
                    </button>
                    <div
                        id="public-menu"
                        className={cn(
                            'max-h-[calc(100dvh-5rem)] basis-full flex-col items-stretch gap-2 overflow-y-auto border-t border-border py-3 text-sm font-medium text-brand-950 lg:flex lg:max-h-none lg:basis-auto lg:flex-row lg:items-center lg:gap-1 lg:overflow-visible lg:border-0 lg:py-0',
                            menuOpen ? 'flex' : 'hidden',
                        )}
                    >
                        {navLink('home', 'Home', '#top')}
                        {navLink('explore', 'Destinations')}
                        <DropdownMenu modal={false}>
                            <DropdownMenuTrigger
                                aria-current={
                                    active === 'places' || active === 'history'
                                        ? 'location'
                                        : undefined
                                }
                                className={cn(navClass, 'cursor-pointer')}
                            >
                                About Us
                                <ChevronDown
                                    aria-hidden="true"
                                    className="size-4"
                                />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                                align="start"
                                className="min-w-56"
                                onCloseAutoFocus={(event) => {
                                    if (!chosenSection.current) return;
                                    event.preventDefault();
                                    scrollToSection(chosenSection.current);
                                    chosenSection.current = null;
                                }}
                            >
                                {aboutLink('places', 'Cities & Municipalities')}
                                {content.history_body &&
                                    aboutLink('history', 'History')}
                            </DropdownMenuContent>
                        </DropdownMenu>
                        {navLink('tourism-partners', 'Tourism Partners')}
                        {!auth.user ? (
                            <TouristRegistrationDialog />
                        ) : tenancy.touristPortal ? (
                            <Link
                                href={touristAccount()}
                                className="inline-flex min-h-11 items-center justify-center rounded-full border border-input px-4 hover:border-brand-600 hover:bg-brand-50"
                            >
                                My Tourist Account
                            </Link>
                        ) : null}
                        <Link
                            href={interactiveMap()}
                            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-highlight px-5 font-semibold text-highlight-foreground transition-colors hover:bg-highlight-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900 lg:ml-1"
                        >
                            <Map aria-hidden="true" className="size-4" />{' '}
                            Explore Map
                        </Link>
                    </div>
                </>
            }
        >
            <Head title={content.browser_title}>
                <meta
                    head-key="description"
                    name="description"
                    content={content.hero_description}
                />
            </Head>
            <LandingHeroCarousel photos={display.hero_urls}>
                <h1
                    id="hero-title"
                    className="max-w-3xl font-heading text-[2.75rem] leading-[1.02] font-extrabold tracking-[-0.03em] break-words sm:text-7xl lg:text-[5.5rem]"
                >
                    {content.hero_title}
                </h1>
                <p className="mt-5 max-w-lg text-lg leading-relaxed whitespace-pre-line text-white/95 sm:mt-6 sm:text-xl">
                    {content.hero_description}
                </p>
                <div className="mt-7 flex flex-wrap gap-3 sm:mt-8">
                    <a
                        href="#explore"
                        className="inline-flex min-h-13 items-center gap-2 rounded-full bg-highlight px-5 font-semibold text-highlight-foreground transition-colors hover:bg-highlight-hover focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:px-7"
                    >
                        Plan Your Visit{' '}
                        <ArrowDown aria-hidden="true" className="size-4" />
                    </a>
                    <Link
                        href={interactiveMap()}
                        className="inline-flex min-h-13 items-center gap-2 rounded-full border border-white/60 px-5 font-semibold text-white transition-colors hover:bg-white hover:text-brand-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:px-7"
                    >
                        <Map aria-hidden="true" className="size-4" /> Open Map
                    </Link>
                </div>
            </LandingHeroCarousel>

            <TripFinder
                provinces={options.provinces}
                lgus={options.lgus}
                categories={options.categories}
                onCategory={(slug) => {
                    setFilters({
                        ...initialDestinationFilters,
                        categories: [slug],
                    });
                    scrollToSection('explore');
                }}
            />

            <AttractionBrowser
                heading={content.region_title}
                options={options}
                filters={filters}
                onFilter={setFilters}
            />

            <RegionAtlas provinces={options.provinces} lgus={options.lgus} />

            {(!auth.user || tenancy.touristPortal) && (
                <TravelPass
                    siteName={content.site_name}
                    signedIn={Boolean(auth.user)}
                />
            )}

            <section
                aria-labelledby="map-heading"
                className="mx-auto max-w-7xl px-6 pt-16 sm:pt-24"
            >
                <div className="mb-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
                    <div>
                        <h2
                            id="map-heading"
                            className="font-heading text-4xl font-bold tracking-tight text-brand-950 sm:text-5xl"
                        >
                            Explore on the Map
                        </h2>
                        <ul
                            aria-label="Map legend"
                            className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-sm text-stone-700"
                        >
                            <li className="flex items-center gap-2">
                                <span
                                    aria-hidden="true"
                                    className="size-3.5 rounded-full bg-brand-700"
                                />
                                Attractions
                            </li>
                            <li className="flex items-center gap-2">
                                <span
                                    aria-hidden="true"
                                    className="size-3.5 rounded-full bg-sun-500"
                                />
                                Tourism businesses
                            </li>
                        </ul>
                    </div>
                    <Button asChild variant="outline" size="lg">
                        <Link href={interactiveMap()}>
                            <Map aria-hidden="true" /> Open Full Map
                        </Link>
                    </Button>
                </div>
                <div className="h-[28rem] sm:h-[34rem]">
                    <DestinationExplorer
                        heading="Explore on the Map"
                        options={options}
                        filters={{
                            ...initialDestinationFilters,
                            page: mapPage,
                        }}
                        onFilter={(next) => setMapPage(next.page)}
                        mapOnly
                    />
                </div>
            </section>

            {content.history_body && (
                <section
                    id="history"
                    aria-labelledby="history-heading"
                    className="mx-auto max-w-7xl px-6 pt-16 sm:pt-24"
                >
                    <div className="grid gap-x-16 gap-y-5 rounded-3xl bg-brand-50 p-7 sm:p-12 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
                        <h2
                            id="history-heading"
                            tabIndex={-1}
                            className="font-heading text-3xl font-bold tracking-tight text-brand-950 outline-none sm:text-4xl"
                        >
                            {content.history_title}
                        </h2>
                        <p className="max-w-prose text-lg leading-relaxed break-words whitespace-pre-wrap text-stone-700">
                            {content.history_body}
                        </p>
                    </div>
                </section>
            )}

            <TourismPartners
                content={content}
                signedIn={Boolean(auth.user)}
                tourist={tenancy.touristPortal}
            />
        </PublicLayout>
    );
}
