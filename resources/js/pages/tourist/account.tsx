import { Form, Head, Link, useForm, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    CalendarDays,
    Compass,
    Download,
    MapPin,
    Plus,
    QrCode,
    SlidersHorizontal,
    Ticket,
    Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { ErrorList } from '@/components/registry-ui';
import InputError from '@/components/input-error';
import LandingHeroCarousel from '@/components/landing-hero-carousel';
import TextLink from '@/components/text-link';
import TouristOriginFields, {
    originDescription,
    type TouristOrigin,
} from '@/components/tourist-origin-fields';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import PublicLayout from '@/layouts/public-layout';
import { home, logout } from '@/routes';
import {
    origin as updateOrigin,
    preferences as updatePreferences,
    qrDownload,
} from '@/routes/tourist';
import { index as reservations } from '@/routes/tourist/reservations';
import { store as startTrip } from '@/routes/tourist/trips';
import { notice as verifyEmail } from '@/routes/verification';
import CompanionFields from './companion-fields';

type Trip = { startedOn: string; companionNames: string[] };

function PanelHeading({
    icon: Icon,
    children,
}: {
    icon: LucideIcon;
    children: string;
}) {
    return (
        <h2 className="flex items-center gap-3 text-lg font-semibold tracking-tight text-brand-950">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-800">
                <Icon aria-hidden="true" className="size-[18px]" />
            </span>
            {children}
        </h2>
    );
}

function CompanionNames({ names }: { names: string[] }) {
    return names.length > 0 ? (
        <ul className="flex flex-wrap gap-2 text-sm">
            {names.map((name, index) => (
                <li
                    key={`${index}-${name}`}
                    className="max-w-full rounded-lg bg-stone-100 px-3 py-1.5 break-words text-stone-700"
                >
                    {name}
                </li>
            ))}
        </ul>
    ) : (
        <p className="text-sm text-stone-700">No companions registered.</p>
    );
}

type Choice = { id: number; name: string };
type Preferences = {
    budget: string;
    stay_nights: string;
    activities: string[];
    categories: number[];
    province_id: number | null;
    lgu_id: number | null;
};
type PreferencesOptions = {
    activities: Record<string, string>;
    categories: Choice[];
    provinces: Choice[];
    lgus: (Choice & { province_id: number })[];
};
type Recommendation = {
    id: number;
    title: string;
    lgu: string;
    url: string;
    reasons: string[];
    activities: string[];
};
type EnterpriseRecommendation = {
    id: number;
    title: string;
    lgu: string;
    url: string;
    rate: { label: string; amount: number };
};

const pesos = new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
});

function toggle<T>(values: T[], value: T) {
    return values.includes(value)
        ? values.filter((entry) => entry !== value)
        : [...values, value];
}

function TravelPreferences({
    preferences,
    options,
}: {
    preferences: Preferences | null;
    options: PreferencesOptions;
}) {
    const form = useForm<Preferences>({
        budget: preferences?.budget == null ? '' : String(preferences.budget),
        stay_nights:
            preferences?.stay_nights == null
                ? ''
                : String(preferences.stay_nights),
        activities: preferences?.activities ?? [],
        categories: (preferences?.categories ?? []).filter((id) =>
            options.categories.some((category) => category.id === id),
        ),
        province_id: preferences?.province_id ?? null,
        lgu_id: preferences?.lgu_id ?? null,
    });

    return (
        <form
            className="grid gap-4"
            onSubmit={(event) => {
                event.preventDefault();
                form.patch(updatePreferences().url, { preserveScroll: true });
            }}
        >
            <fieldset className="grid gap-2 sm:grid-cols-2">
                <legend className="mb-2 font-medium">
                    What would you like to do?
                </legend>
                {Object.entries(options.activities).map(([key, label]) => (
                    <label
                        key={key}
                        className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-stone-200 px-3 py-2 text-sm has-checked:border-brand-400 has-checked:bg-brand-50"
                    >
                        <input
                            type="checkbox"
                            className="accent-brand-800"
                            checked={form.data.activities.includes(key)}
                            onChange={() =>
                                form.setData(
                                    'activities',
                                    toggle(form.data.activities, key),
                                )
                            }
                        />
                        {label}
                    </label>
                ))}
            </fieldset>
            {options.categories.length > 0 && (
                <fieldset className="grid gap-2 sm:grid-cols-2">
                    <legend className="mb-2 font-medium">
                        What kinds of places interest you?
                    </legend>
                    {options.categories.map(({ id, name }) => (
                        <label
                            key={id}
                            className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-stone-200 px-3 py-2 text-sm has-checked:border-brand-400 has-checked:bg-brand-50"
                        >
                            <input
                                type="checkbox"
                                className="accent-brand-800"
                                checked={form.data.categories.includes(id)}
                                onChange={() =>
                                    form.setData(
                                        'categories',
                                        toggle(form.data.categories, id),
                                    )
                                }
                            />
                            {name}
                        </label>
                    ))}
                </fieldset>
            )}
            <label className="grid gap-2 text-sm font-medium">
                Where would you like to explore?
                <select
                    className="h-9 rounded-md border px-2"
                    value={form.data.province_id ?? ''}
                    onChange={(event) =>
                        form.setData({
                            ...form.data,
                            province_id: Number(event.target.value) || null,
                            lgu_id: null,
                        })
                    }
                >
                    <option value="">Anywhere in NIR</option>
                    {options.provinces.map(({ id, name }) => (
                        <option key={id} value={id}>
                            {name}
                        </option>
                    ))}
                </select>
            </label>
            {form.data.province_id && (
                <label className="grid gap-2 text-sm font-medium">
                    Destination City or Municipality
                    <select
                        className="h-9 rounded-md border px-2"
                        value={form.data.lgu_id ?? ''}
                        onChange={(event) =>
                            form.setData(
                                'lgu_id',
                                Number(event.target.value) || null,
                            )
                        }
                    >
                        <option value="">Anywhere in this province</option>
                        {options.lgus
                            .filter(
                                (lgu) =>
                                    lgu.province_id === form.data.province_id,
                            )
                            .map(({ id, name }) => (
                                <option key={id} value={id}>
                                    {name}
                                </option>
                            ))}
                    </select>
                </label>
            )}
            <label className="grid gap-2 text-sm font-medium">
                Length of Stay (Nights)
                <Input
                    type="number"
                    min={0}
                    step={1}
                    value={form.data.stay_nights}
                    onChange={(event) =>
                        form.setData('stay_nights', event.target.value)
                    }
                    aria-describedby="stay-nights-help"
                />
                <span
                    id="stay-nights-help"
                    className="font-normal text-stone-700"
                >
                    Optional. Enter 0 for a day trip.
                </span>
            </label>
            <label className="grid gap-2 text-sm font-medium">
                Maximum Enterprise Rate (PHP)
                <Input
                    type="number"
                    min={0}
                    max={99999999.99}
                    step="0.01"
                    value={form.data.budget}
                    onChange={(event) =>
                        form.setData('budget', event.target.value)
                    }
                    aria-describedby="enterprise-budget-help"
                />
            </label>
            <p id="enterprise-budget-help" className="text-sm text-stone-700">
                Optional. Compare individual published rates such as room or
                entrance fees. Check each rate’s details when planning your
                group’s total cost.
            </p>
            <ErrorList errors={form.errors} />
            <Button className="justify-self-start" disabled={form.processing}>
                Save Preferences
            </Button>
        </form>
    );
}

export default function TouristAccount({
    origin,
    companionNames,
    currentTripId,
    trips,
    registrationTrip,
    today,
    maxCompanions,
    visitCode,
    visitQr,
    preferences,
    preferenceOptions,
    recommendations,
    enterpriseRecommendations,
}: {
    origin: TouristOrigin | null;
    companionNames: string[];
    currentTripId: number | null;
    trips: (Trip & {
        id: number;
        travelStartDate: string | null;
        travelEndDate: string | null;
    })[];
    registrationTrip: Trip | null;
    today: string;
    maxCompanions: number;
    visitCode: string | null;
    visitQr: string | null;
    preferences: Preferences | null;
    preferenceOptions: PreferencesOptions;
    recommendations: Recommendation[];
    enterpriseRecommendations: EnterpriseRecommendation[];
}) {
    const { auth, display, flash } = usePage().props;
    const [showTripForm, setShowTripForm] = useState(false);
    const panel =
        'grid min-w-0 scroll-mt-5 gap-4 rounded-2xl border border-border bg-white p-5 shadow-card sm:p-6';
    const accountSections = [
        { href: '#travel-pass', label: 'Travel Pass', icon: QrCode },
        {
            href: '#travel-companions',
            label: 'Trips & Companions',
            icon: Users,
        },
        {
            href: '#travel-preferences',
            label: 'Preferences',
            icon: SlidersHorizontal,
        },
        { href: '#recommendations', label: 'Recommendations', icon: Compass },
    ];
    return (
        <PublicLayout
            navigation={<TextLink href={logout()}>Sign Out</TextLink>}
        >
            <Head title="My Tourist Account" />
            <div className="space-y-5 py-6 sm:py-10">
                <LandingHeroCarousel photos={display?.hero_urls ?? []} compact>
                    <div className="flex flex-wrap items-end justify-between gap-6">
                        <div className="min-w-0">
                            <h1
                                id="tourist-account-title"
                                className="font-heading text-4xl leading-tight font-bold tracking-tight sm:text-5xl"
                            >
                                My Tourist Account
                            </h1>
                            <p className="mt-3 text-sm break-words text-brand-100 sm:text-base">
                                Welcome, {auth.user.name}.
                            </p>
                        </div>
                        <Button
                            asChild
                            className="min-h-11 bg-white text-brand-900 hover:bg-brand-100"
                        >
                            <Link href={reservations()}>
                                <Ticket aria-hidden="true" />
                                My Reservations
                                <ArrowRight aria-hidden="true" />
                            </Link>
                        </Button>
                    </div>
                </LandingHeroCarousel>
                <nav
                    aria-label="Tourist account sections"
                    className="flex flex-wrap gap-2"
                >
                    {accountSections.map(({ href, label, icon: Icon }) => (
                        <a
                            key={href}
                            href={href}
                            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-stone-200 bg-white px-4 text-sm font-medium text-brand-950 hover:border-brand-300 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2"
                        >
                            <Icon
                                aria-hidden="true"
                                className="size-4 text-sun-600"
                            />
                            {label}
                        </a>
                    ))}
                </nav>
                {flash.success && (
                    <p
                        role="status"
                        className="rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm font-medium text-brand-900"
                    >
                        {flash.success}
                    </p>
                )}
                <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                    <div className="grid gap-5">
                        <section id="travel-pass" className={panel}>
                            <PanelHeading icon={QrCode}>
                                NIR Tourist Travel Pass
                            </PanelHeading>
                            {!auth.user.email_verified_at ? (
                                <p className="text-sm text-stone-700">
                                    <TextLink href={verifyEmail()}>
                                        Verify your email
                                    </TextLink>{' '}
                                    to get your QR code and request
                                    reservations.
                                </p>
                            ) : visitQr ? (
                                <>
                                    <p className="text-sm text-stone-700">
                                        Show this code to enterprise staff when
                                        you arrive. The enterprise records your
                                        name, place of origin, and registered
                                        companion names when it checks you in.
                                    </p>
                                    <div className="grid place-items-center rounded-2xl border border-dashed border-brand-200 bg-brand-50/60 px-2 py-4">
                                        <img
                                            src={visitQr}
                                            alt="Your tourist check-in QR code"
                                            width={256}
                                            height={256}
                                            className="h-auto max-w-full rounded-xl bg-white p-2 shadow-sm"
                                        />
                                    </div>
                                    <Button
                                        asChild
                                        className="min-h-11 justify-self-stretch bg-highlight text-highlight-foreground hover:bg-highlight-hover"
                                    >
                                        <a href={qrDownload().url}>
                                            <Download aria-hidden="true" />
                                            Download QR Code
                                        </a>
                                    </Button>
                                    <details className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2">
                                        <summary className="cursor-pointer text-sm font-medium text-brand-950">
                                            Manual check-in code
                                        </summary>
                                        <code className="mt-2 block text-xs break-all">
                                            {visitCode}
                                        </code>
                                    </details>
                                </>
                            ) : (
                                <p className="text-sm text-stone-700">
                                    Save your place of origin to get your QR
                                    code.
                                </p>
                            )}
                        </section>
                        <section id="travel-companions" className={panel}>
                            <PanelHeading icon={Users}>
                                Current Travel Companions
                            </PanelHeading>
                            <CompanionNames names={companionNames} />
                            <Button
                                type="button"
                                variant="outline"
                                className="justify-self-start"
                                aria-expanded={showTripForm}
                                onClick={() => setShowTripForm(!showTripForm)}
                            >
                                {!showTripForm && <Plus aria-hidden="true" />}
                                {showTripForm
                                    ? 'Cancel New Trip'
                                    : 'Start a New Trip'}
                            </Button>
                            {showTripForm && (
                                <Form
                                    {...startTrip.form()}
                                    className="grid gap-3"
                                    options={{ preserveScroll: true }}
                                    onSuccess={() => setShowTripForm(false)}
                                >
                                    {({ errors, processing }) => (
                                        <>
                                            <div className="grid gap-2">
                                                <Label htmlFor="travel-start-date">
                                                    Travel Start Date
                                                </Label>
                                                <Input
                                                    id="travel-start-date"
                                                    name="travel_start_date"
                                                    type="date"
                                                    min="1900-01-01"
                                                    required
                                                    aria-invalid={
                                                        !!errors.travel_start_date
                                                    }
                                                />
                                                <InputError
                                                    message={
                                                        errors.travel_start_date
                                                    }
                                                />
                                            </div>
                                            <div className="grid gap-2">
                                                <Label htmlFor="travel-end-date">
                                                    Travel End Date
                                                </Label>
                                                <Input
                                                    id="travel-end-date"
                                                    name="travel_end_date"
                                                    type="date"
                                                    required
                                                    aria-invalid={
                                                        !!errors.travel_end_date
                                                    }
                                                />
                                                <InputError
                                                    message={
                                                        errors.travel_end_date
                                                    }
                                                />
                                            </div>
                                            <CompanionFields
                                                forTrip
                                                today={today}
                                                maxCompanions={maxCompanions}
                                                errors={errors}
                                            />
                                            <Button
                                                disabled={processing}
                                                className="justify-self-start"
                                            >
                                                Save New Trip
                                            </Button>
                                        </>
                                    )}
                                </Form>
                            )}
                        </section>
                        <section className={panel}>
                            <PanelHeading icon={CalendarDays}>
                                Trip History
                            </PanelHeading>
                            {trips.map((trip) => (
                                <div
                                    key={trip.id}
                                    className="grid gap-2 border-l-2 border-brand-200 py-1 pl-4"
                                >
                                    <h3 className="text-sm font-medium">
                                        {trip.travelStartDate &&
                                        trip.travelEndDate ? (
                                            <>
                                                <time
                                                    dateTime={
                                                        trip.travelStartDate
                                                    }
                                                >
                                                    {trip.travelStartDate}
                                                </time>
                                                {' to '}
                                                <time
                                                    dateTime={
                                                        trip.travelEndDate
                                                    }
                                                >
                                                    {trip.travelEndDate}
                                                </time>
                                            </>
                                        ) : (
                                            <>
                                                Saved{' '}
                                                <time dateTime={trip.startedOn}>
                                                    {trip.startedOn}
                                                </time>{' '}
                                                · Travel dates unavailable
                                            </>
                                        )}
                                        {trip.id === currentTripId &&
                                            ' · Current trip'}
                                    </h3>
                                    <CompanionNames
                                        names={trip.companionNames}
                                    />
                                </div>
                            ))}
                            {registrationTrip && (
                                <div className="grid gap-2 border-l-2 border-stone-200 py-1 pl-4">
                                    <h3 className="text-sm font-medium">
                                        At registration ·{' '}
                                        <time
                                            dateTime={
                                                registrationTrip.startedOn
                                            }
                                        >
                                            {registrationTrip.startedOn}
                                        </time>
                                    </h3>
                                    <CompanionNames
                                        names={registrationTrip.companionNames}
                                    />
                                </div>
                            )}
                            {!registrationTrip && trips.length === 0 && (
                                <p className="text-sm text-stone-700">
                                    No trips recorded yet.
                                </p>
                            )}
                        </section>
                        <section className={panel}>
                            {origin && (
                                <p className="text-sm">
                                    Current origin: {originDescription(origin)}
                                </p>
                            )}
                            <Form
                                {...updateOrigin.form()}
                                className="grid gap-3"
                            >
                                {({ errors, processing }) => (
                                    <>
                                        <TouristOriginFields
                                            origin={origin}
                                            errors={errors}
                                        />
                                        <Button
                                            className="justify-self-start"
                                            disabled={processing}
                                        >
                                            Save Origin
                                        </Button>
                                    </>
                                )}
                            </Form>
                        </section>
                    </div>
                    <div className="grid gap-5">
                        <section id="travel-preferences" className={panel}>
                            <PanelHeading icon={SlidersHorizontal}>
                                My Travel Preferences
                            </PanelHeading>
                            <TravelPreferences
                                preferences={preferences}
                                options={preferenceOptions}
                            />
                        </section>
                        <section id="recommendations" className={panel}>
                            <PanelHeading icon={Compass}>
                                Recommended for You
                            </PanelHeading>
                            {recommendations.length ? (
                                <ul className="grid gap-3">
                                    {recommendations.map((item) => (
                                        <li
                                            key={item.id}
                                            className="grid gap-2 rounded-xl border border-stone-200 bg-stone-50 p-4 text-sm"
                                        >
                                            <Link
                                                href={item.url}
                                                className="flex items-start justify-between gap-3 text-base font-semibold text-brand-950 hover:underline"
                                            >
                                                {item.title}
                                                <ArrowRight
                                                    aria-hidden="true"
                                                    className="mt-1 size-4 shrink-0"
                                                />
                                            </Link>
                                            <p className="flex items-center gap-1.5 text-stone-600">
                                                <MapPin
                                                    aria-hidden="true"
                                                    className="size-3.5"
                                                />
                                                {item.lgu}
                                            </p>
                                            <p>
                                                Matches your interests in{' '}
                                                {item.reasons.join(', ')}.
                                            </p>
                                            {item.activities.length > 0 && (
                                                <p>
                                                    Suggested activities here:{' '}
                                                    {item.activities.join(', ')}
                                                </p>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="rounded-xl bg-stone-50 p-4 text-sm text-stone-700">
                                    {preferences?.activities.length ||
                                    preferences?.categories.length
                                        ? 'No published attractions match. Try a wider destination or adjust your interests.'
                                        : 'Save some activities or attraction types to see your recommendations.'}
                                </p>
                            )}
                            <Button
                                asChild
                                variant="outline"
                                className="justify-self-start"
                            >
                                <Link href={`${home().url}#explore`}>
                                    Browse all destinations{' '}
                                    <ArrowRight aria-hidden="true" />
                                </Link>
                            </Button>
                        </section>
                        <section className={panel}>
                            <PanelHeading icon={Ticket}>
                                Tourism Enterprises Within Your Budget
                            </PanelHeading>
                            {enterpriseRecommendations.length ? (
                                <ul className="grid gap-3">
                                    {enterpriseRecommendations.map((item) => (
                                        <li
                                            key={item.id}
                                            className="grid gap-2 rounded-xl border border-stone-200 bg-stone-50 p-4 text-sm"
                                        >
                                            <Link
                                                href={item.url}
                                                className="flex items-start justify-between gap-3 text-base font-semibold text-brand-950 hover:underline"
                                            >
                                                {item.title}
                                                <ArrowRight
                                                    aria-hidden="true"
                                                    className="mt-1 size-4 shrink-0"
                                                />
                                            </Link>
                                            <p className="flex items-center gap-1.5 text-stone-600">
                                                <MapPin
                                                    aria-hidden="true"
                                                    className="size-3.5"
                                                />
                                                {item.lgu}
                                            </p>
                                            <p>
                                                <strong className="text-brand-900">
                                                    {pesos.format(
                                                        item.rate.amount,
                                                    )}
                                                </strong>{' '}
                                                · {item.rate.label}
                                            </p>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="rounded-xl bg-stone-50 p-4 text-sm text-stone-700">
                                    {preferences?.budget != null
                                        ? 'No published rates match your budget and destination.'
                                        : 'Save a maximum rate to see budget matches.'}
                                </p>
                            )}
                        </section>
                    </div>
                </div>
            </div>
        </PublicLayout>
    );
}
