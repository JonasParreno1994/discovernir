import { Head, Link, usePage, useRemember } from '@inertiajs/react';
import {
    ArrowDown,
    ArrowRight,
    Building2,
    ChevronDown,
    Landmark,
    Map,
    MapPin,
    Menu,
    X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import DestinationExplorer from '@/components/destination-explorer';
import EnterpriseRegistrationDialog from '@/components/enterprise-registration-dialog';
import ExploreAddressForm from '@/components/explore-address-form';
import LandingHeroCarousel from '@/components/landing-hero-carousel';
import TouristRegistrationDialog from '@/components/tourist-registration-dialog';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import PublicLayout from '@/layouts/public-layout';
import { cn } from '@/lib/utils';
import { dashboard, register } from '@/routes';
import { signIn as enterpriseSignIn } from '@/routes/enterprise';
import { index as touristAccount } from '@/routes/tourist';
import { map as interactiveMap } from '@/routes/tourism';
import type { LandingPageDisplay } from '@/types/landing-page';
import {
    initialDestinationFilters,
    type ExplorerOptions,
} from '@/types/public-tourism';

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
    const historyHeading = useRef<HTMLHeadingElement>(null);
    const historySelected = useRef(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const closeMenu = () => setMenuOpen(false);

    return (
        <PublicLayout
            fullWidthMain
            navigation={
                <>
                    <button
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
                            'basis-full flex-col items-stretch gap-2 border-t border-border py-3 text-sm font-medium text-brand-950 lg:flex lg:basis-auto lg:flex-row lg:items-center lg:gap-1 lg:border-0 lg:py-0',
                            menuOpen ? 'flex' : 'hidden',
                        )}
                    >
                        <a
                            href="#top"
                            onClick={closeMenu}
                            className="inline-flex min-h-11 items-center rounded-lg px-3 hover:bg-brand-50 hover:text-brand-700"
                        >
                            Home
                        </a>
                        <DropdownMenu modal={false}>
                            <DropdownMenuTrigger className="inline-flex min-h-11 items-center gap-1 rounded-lg px-3 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2">
                                About Us
                                <ChevronDown
                                    aria-hidden="true"
                                    className="size-4"
                                />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                                align="start"
                                onCloseAutoFocus={(event) => {
                                    if (!historySelected.current) return;
                                    historySelected.current = false;
                                    event.preventDefault();
                                    historyHeading.current?.focus({
                                        preventScroll: true,
                                    });
                                }}
                            >
                                {content.history_body ? (
                                    <DropdownMenuItem
                                        asChild
                                        onSelect={() => {
                                            historySelected.current = true;
                                            closeMenu();
                                        }}
                                    >
                                        <a href="#history">History</a>
                                    </DropdownMenuItem>
                                ) : (
                                    <DropdownMenuItem disabled>
                                        History
                                    </DropdownMenuItem>
                                )}
                            </DropdownMenuContent>
                        </DropdownMenu>
                        <a
                            href="#explore"
                            onClick={closeMenu}
                            className="inline-flex min-h-11 items-center rounded-lg px-3 hover:bg-brand-50 hover:text-brand-700"
                        >
                            Destinations
                        </a>
                        <a
                            href="#tourism-partners"
                            onClick={closeMenu}
                            className="inline-flex min-h-11 items-center rounded-lg px-3 hover:bg-brand-50 hover:text-brand-700"
                        >
                            Tourism Partners
                        </a>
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
                    className="max-w-3xl font-heading text-5xl leading-[1.02] font-extrabold tracking-[-0.03em] break-words sm:text-7xl lg:text-[5.5rem]"
                >
                    {content.hero_title}
                </h1>
                <p className="mt-6 max-w-lg text-lg leading-relaxed whitespace-pre-line text-white/95 sm:text-xl">
                    {content.hero_description}
                </p>
                <div className="mt-7 flex flex-wrap gap-3">
                    <a
                        href="#explore"
                        className="inline-flex min-h-12 items-center gap-2 rounded-full bg-highlight px-6 text-sm font-semibold text-highlight-foreground transition-colors hover:bg-highlight-hover focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                    >
                        Plan Your Visit{' '}
                        <ArrowDown aria-hidden="true" className="size-4" />
                    </a>
                    <Link
                        href={interactiveMap()}
                        className="inline-flex min-h-12 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-brand-900 transition-colors hover:bg-brand-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                    >
                        <Map aria-hidden="true" className="size-4" /> Open Map
                    </Link>
                    <a
                        href="#explore-by-address"
                        className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/65 px-6 text-sm font-semibold text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                    >
                        <MapPin aria-hidden="true" className="size-4" /> Explore
                        by Address
                    </a>
                </div>
            </LandingHeroCarousel>

            <div
                id="explore-by-address"
                className="relative z-10 mx-auto -mt-16 max-w-7xl px-6"
            >
                <ExploreAddressForm
                    provinces={options.provinces}
                    lgus={options.lgus}
                    showHeading
                />
            </div>

            <DestinationExplorer
                heading={content.region_title}
                options={options}
                filters={filters}
                onFilter={setFilters}
            />

            <div className="mx-auto max-w-7xl px-6 pt-14 sm:pt-20">
                <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
                    <h2 className="font-heading text-3xl font-bold tracking-tight text-brand-950 sm:text-4xl">
                        Explore on the Map
                    </h2>
                    <ul
                        aria-label="Map legend"
                        className="flex gap-5 text-sm text-stone-700"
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
                <div className="h-[28rem] sm:h-[36rem]">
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
            </div>

            {content.history_body && (
                <section
                    id="history"
                    aria-labelledby="history-heading"
                    className="mx-auto max-w-7xl px-6 pt-14 sm:pt-20"
                >
                    <div className="rounded-3xl bg-brand-50 p-7 sm:p-12">
                        <h2
                            id="history-heading"
                            ref={historyHeading}
                            tabIndex={-1}
                            className="font-heading text-3xl font-bold tracking-tight text-brand-950 sm:text-4xl"
                        >
                            {content.history_title}
                        </h2>
                        <p className="mt-5 max-w-prose leading-relaxed break-words whitespace-pre-wrap text-stone-700">
                            {content.history_body}
                        </p>
                    </div>
                </section>
            )}

            <section
                id="tourism-partners"
                aria-labelledby="partners-heading"
                className="mx-auto max-w-7xl px-6 py-14 sm:py-20"
            >
                <h2
                    id="partners-heading"
                    className="font-heading text-3xl font-bold tracking-tight text-brand-950 sm:text-4xl"
                >
                    Tourism Partners
                </h2>
                <div className="mt-7 grid gap-5 md:grid-cols-2">
                    <article className="rounded-3xl bg-brand-50 p-6 sm:p-8">
                        <span className="grid size-12 place-items-center rounded-2xl bg-brand-700 text-white">
                            <Landmark aria-hidden="true" className="size-6" />
                        </span>
                        <h3 className="mt-4 text-xl font-semibold text-brand-950">
                            LGU Tourism Offices
                        </h3>
                        {!tenancy.touristPortal && (
                            <div className="mt-4 flex flex-wrap items-center gap-2">
                                <Button
                                    asChild
                                    className="h-auto min-h-11 whitespace-normal"
                                >
                                    <Link
                                        href={
                                            auth.user ? dashboard() : register()
                                        }
                                    >
                                        {auth.user
                                            ? 'Open Dashboard'
                                            : content.registration_button}
                                        <ArrowRight aria-hidden="true" />
                                    </Link>
                                </Button>
                                {!auth.user && (
                                    <Button
                                        asChild
                                        variant="outline"
                                        className="h-auto min-h-11 whitespace-normal text-brand-950"
                                    >
                                        <Link
                                            href={register.url() + '#sign-in'}
                                        >
                                            {content.sign_in_button}
                                        </Link>
                                    </Button>
                                )}
                            </div>
                        )}
                        <details className="mt-6 border-t border-border pt-3">
                            <summary className="min-h-11 cursor-pointer py-2 font-medium text-brand-950">
                                {content.registration_title}
                            </summary>
                            <ol className="mt-2 list-decimal space-y-3 pl-5 text-sm text-stone-700">
                                {content.registration_steps.map(
                                    (step, index) => (
                                        <li key={index}>
                                            <strong className="block text-stone-900">
                                                {step.title}
                                            </strong>
                                            <p className="whitespace-pre-line">
                                                {step.description}
                                            </p>
                                        </li>
                                    ),
                                )}
                            </ol>
                        </details>
                    </article>
                    <article className="rounded-3xl bg-sun-50 p-6 sm:p-8">
                        <span className="grid size-12 place-items-center rounded-2xl bg-sun-600 text-white">
                            <Building2 aria-hidden="true" className="size-6" />
                        </span>
                        <h3 className="mt-4 text-xl font-semibold text-brand-950">
                            Tourism Enterprises
                        </h3>
                        <p className="mt-2 text-sm text-stone-700">
                            Register your tourism business or track an existing
                            application.
                        </p>
                        <div className="mt-4 flex flex-wrap items-center gap-2">
                            <EnterpriseRegistrationDialog
                                signedIn={Boolean(auth.user)}
                            />
                            {!auth.user && (
                                <Button
                                    asChild
                                    variant="outline"
                                    className="h-auto min-h-11 whitespace-normal"
                                >
                                    <Link href={enterpriseSignIn()}>
                                        Enterprise Login
                                    </Link>
                                </Button>
                            )}
                        </div>
                    </article>
                </div>
            </section>
        </PublicLayout>
    );
}
