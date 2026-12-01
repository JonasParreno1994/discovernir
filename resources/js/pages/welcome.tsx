import { Head, Link, usePage, useRemember } from '@inertiajs/react';
import {
    ArrowDown,
    ArrowRight,
    Building2,
    ChevronDown,
    Landmark,
    Map,
    MapPin,
} from 'lucide-react';
import { useRef } from 'react';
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

    return (
        <PublicLayout
            fullWidthMain
            navigation={
                <div className="flex flex-wrap items-center gap-1 text-sm font-medium text-teal-950 sm:gap-3">
                    <a
                        href="#top"
                        className="inline-flex min-h-11 items-center rounded-lg px-2 hover:bg-teal-50"
                    >
                        Home
                    </a>
                    <DropdownMenu modal={false}>
                        <DropdownMenuTrigger className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2">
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
                        className="inline-flex min-h-11 items-center rounded-lg px-2 hover:bg-teal-50"
                    >
                        Destinations
                    </a>
                    <a
                        href="#tourism-partners"
                        className="inline-flex min-h-11 items-center rounded-lg px-2 hover:bg-teal-50"
                    >
                        Tourism Partners
                    </a>
                    {!auth.user ? (
                        <TouristRegistrationDialog />
                    ) : tenancy.touristPortal ? (
                        <Link
                            href={touristAccount()}
                            className="inline-flex min-h-11 items-center rounded-full border border-teal-800/25 px-4 hover:bg-teal-50"
                        >
                            My Tourist Account
                        </Link>
                    ) : null}
                    <Link
                        href={interactiveMap()}
                        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-teal-900 px-4 font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-900"
                    >
                        <Map aria-hidden="true" className="size-4" /> Explore
                        Map
                    </Link>
                </div>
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
                    className="max-w-3xl font-serif text-5xl leading-[1.02] break-words sm:text-7xl lg:text-8xl"
                >
                    {content.hero_title}
                </h1>
                <p className="mt-5 max-w-lg leading-relaxed whitespace-pre-line text-white/95 sm:text-lg">
                    {content.hero_description}
                </p>
                <div className="mt-7 flex flex-wrap gap-3">
                    <a
                        href="#explore"
                        className="inline-flex min-h-12 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-teal-950 hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-4"
                    >
                        Plan Your Visit{' '}
                        <ArrowDown aria-hidden="true" className="size-4" />
                    </a>
                    <Link
                        href={interactiveMap()}
                        className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/65 bg-teal-950/60 px-5 text-sm font-semibold text-white hover:bg-teal-950 focus-visible:outline-2 focus-visible:outline-offset-4"
                    >
                        <Map aria-hidden="true" className="size-4" /> Open Map
                    </Link>
                    <a
                        href="#explore-by-address"
                        className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/65 bg-teal-950/60 px-5 text-sm font-semibold text-white hover:bg-teal-950 focus-visible:outline-2 focus-visible:outline-offset-4"
                    >
                        <MapPin aria-hidden="true" className="size-4" /> Explore
                        by Address
                    </a>
                </div>
            </LandingHeroCarousel>

            <div
                id="explore-by-address"
                className="relative z-10 mx-auto -mt-10 max-w-5xl scroll-mt-6 px-6"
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

            <div className="mx-auto max-w-6xl px-6 pt-12 sm:pt-16">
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
                    className="mx-auto max-w-6xl scroll-mt-6 px-6 py-12 sm:py-16"
                >
                    <div className="rounded-2xl border border-stone-200 bg-white p-6 sm:p-10">
                        <h2
                            id="history-heading"
                            ref={historyHeading}
                            tabIndex={-1}
                            className="font-serif text-4xl text-teal-950"
                        >
                            {content.history_title}
                        </h2>
                        <p className="mt-4 leading-relaxed break-words whitespace-pre-wrap text-stone-700">
                            {content.history_body}
                        </p>
                    </div>
                </section>
            )}

            <section
                id="tourism-partners"
                aria-labelledby="partners-heading"
                className="mx-auto max-w-6xl scroll-mt-6 px-6 py-12 sm:py-16"
            >
                <h2
                    id="partners-heading"
                    className="font-serif text-4xl text-teal-950"
                >
                    Tourism Partners
                </h2>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <article className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-7">
                        <Landmark
                            aria-hidden="true"
                            className="size-6 text-teal-800"
                        />
                        <h3 className="mt-3 text-xl font-semibold text-teal-950">
                            LGU Tourism Offices
                        </h3>
                        {!tenancy.touristPortal && (
                            <div className="mt-4 flex flex-wrap items-center gap-2">
                                <Button
                                    asChild
                                    className="h-auto min-h-11 bg-teal-900 whitespace-normal text-white hover:bg-teal-800"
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
                                        className="h-auto min-h-11 whitespace-normal text-teal-950"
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
                        <details className="mt-5 border-t border-stone-200 pt-3">
                            <summary className="min-h-11 cursor-pointer py-2 font-medium text-teal-950">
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
                    <article className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-7">
                        <Building2
                            aria-hidden="true"
                            className="size-6 text-teal-800"
                        />
                        <h3 className="mt-3 text-xl font-semibold text-teal-950">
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
                                    className="h-auto min-h-11 bg-teal-900 whitespace-normal text-white hover:bg-teal-800"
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
