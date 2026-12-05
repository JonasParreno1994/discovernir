import { Head, Link } from '@inertiajs/react';
import {
    ArrowRight,
    ArrowUpRight,
    Building2,
    MapPinned,
    UsersRound,
} from 'lucide-react';
import { lguNavigation } from '@/lib/lgu-navigation';
import LandscapeScene from '@/components/landscape-scene';
import { Panel } from '@/components/registry-ui';
import { index as capacityPlanning } from '@/routes/catalog/capacity';
import { index as enterpriseArrivals } from '@/routes/lgu-enterprise-arrivals';
import { explore } from '@/routes/tourism';
import type { Tenancy } from '@/types/tenancy';
import type { ForecastRange } from '@/components/demand-forecast-panels';

export type LguOverview = {
    id: number;
    name: string;
    province: string;
    photo: string | null;
    month: string;
    arrivals: number;
    arrivalTrend: { month: string; arrivals: number }[];
    visitForecast: {
        year: number;
        testData: boolean;
        months: {
            month: string;
            actual: number | null;
            forecast: number | null;
        }[];
        uncertainty: (ForecastRange & { month: string }) | null;
    };
    capacityFlags: number;
    enterprises: number;
    attractions: number;
};

function VisitForecastChart({
    year,
    testData,
    months,
    uncertainty,
    capacityFlags,
}: LguOverview['visitForecast'] & Pick<LguOverview, 'capacityFlags'>) {
    const peak = Math.max(
        1,
        ...months.map(({ actual, forecast }) => actual ?? forecast ?? 0),
    );
    const number = new Intl.NumberFormat('en-PH');
    const monthName = new Intl.DateTimeFormat('en-PH', {
        month: 'short',
        timeZone: 'UTC',
    });

    return (
        <Panel title={`Monthly Visits Forecast · ${year}`}>
            <p className="text-sm text-muted-foreground">
                Forecasts use verified visits from the same month last year.
            </p>
            <details className="mt-3 rounded-md border p-3 text-sm">
                <summary className="cursor-pointer font-semibold">
                    Why this forecast?
                </summary>
                <p className="mt-2 text-muted-foreground">
                    Each forecast uses one verified report for the same month
                    last year. Months without a usable report have no forecast.
                </p>
                <ul className="mt-2 space-y-1">
                    {months
                        .filter(({ forecast }) => forecast !== null)
                        .map(({ month, forecast }) => {
                            const label = monthName.format(
                                new Date(`${month}-01T00:00:00Z`),
                            );
                            return (
                                <li key={month}>
                                    <strong>
                                        {label} {year}
                                    </strong>{' '}
                                    uses {number.format(forecast ?? 0)} verified
                                    visits from {label} {year - 1}.
                                </li>
                            );
                        })}
                </ul>
            </details>
            {testData && (
                <p className="mt-2 text-sm font-medium">
                    Contains test data. For demonstration only.
                </p>
            )}
            {uncertainty ? (
                <p className="mt-2 text-sm">
                    <strong>
                        {monthName.format(
                            new Date(`${uncertainty.month}-01T00:00:00Z`),
                        )}{' '}
                        prediction range
                    </strong>{' '}
                    {number.format(uncertainty.lower)}–
                    {number.format(uncertainty.upper)} visits.{' '}
                    {uncertainty.level}% target coverage, estimated from{' '}
                    {uncertainty.sampleCount} historical forecast errors.
                </p>
            ) : (
                <p className="mt-2 text-sm text-muted-foreground">
                    A current-month prediction range requires a scheduled run
                    with at least ten eligible historical forecast errors.
                </p>
            )}
            <Link
                href={capacityPlanning()}
                className="mt-2 inline-block text-sm font-medium text-primary underline underline-offset-4"
            >
                Review monthly capacity
                {capacityFlags > 0 &&
                    ` (${capacityFlags} flagged ${capacityFlags === 1 ? 'month' : 'months'})`}
            </Link>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
                <span className="flex items-center gap-2">
                    <span
                        aria-hidden="true"
                        className="size-3 rounded-sm bg-chart-1"
                    />{' '}
                    Verified visits
                </span>
                <span className="flex items-center gap-2">
                    <span
                        aria-hidden="true"
                        className="size-3 rounded-sm border border-dashed border-chart-2 bg-chart-2/25"
                    />{' '}
                    Forecast
                </span>
                <span className="text-muted-foreground">
                    — No verified data
                </span>
            </div>
            <div className="mt-4 overflow-x-auto">
                <ul
                    aria-label={`Monthly visits for ${year}`}
                    className="grid min-w-[36rem] grid-cols-12 gap-2"
                >
                    {months.map(({ month, actual, forecast }) => {
                        const value = actual ?? forecast;
                        const label = monthName.format(
                            new Date(`${month}-01T00:00:00Z`),
                        );

                        return (
                            <li
                                key={month}
                                className="flex min-w-0 flex-col text-center text-xs"
                            >
                                <span className="sr-only">
                                    {label} {year},{' '}
                                    {value === null
                                        ? 'no verified data'
                                        : `${actual === null ? 'forecast' : 'verified'} ${number.format(value)} visits`}
                                </span>
                                <div
                                    aria-hidden="true"
                                    className="flex h-36 flex-col items-center justify-end gap-1 border-b sm:h-44"
                                >
                                    <span
                                        className="max-w-full truncate font-semibold tabular-nums"
                                        title={
                                            value === null
                                                ? undefined
                                                : number.format(value)
                                        }
                                    >
                                        {value === null
                                            ? '—'
                                            : number.format(value)}
                                    </span>
                                    {value !== null && (
                                        <span
                                            className={
                                                actual === null
                                                    ? 'w-2/3 rounded-t-md border border-b-0 border-dashed border-chart-2 bg-chart-2/25'
                                                    : 'w-2/3 rounded-t-md bg-chart-1'
                                            }
                                            style={{
                                                height: `${Math.max(value === 0 ? 0 : 1, (value / peak) * 75)}%`,
                                            }}
                                        />
                                    )}
                                </div>
                                <span
                                    aria-hidden="true"
                                    className="mt-2 text-muted-foreground"
                                >
                                    {label}
                                </span>
                            </li>
                        );
                    })}
                </ul>
            </div>
        </Panel>
    );
}

export default function LguDashboard({
    overview,
    tenancy,
}: {
    overview: LguOverview;
    tenancy: Tenancy;
}) {
    const groups = lguNavigation(tenancy);
    const peakArrivals = Math.max(
        1,
        ...overview.arrivalTrend.map(({ arrivals }) => arrivals),
    );
    const counts = [
        {
            label: 'Recorded guest arrivals',
            period: overview.month,
            value: overview.arrivals,
            icon: UsersRound,
        },
        {
            label: 'Active verified enterprises',
            value: overview.enterprises,
            icon: Building2,
        },
        {
            label: 'Published tourism spots',
            value: overview.attractions,
            icon: MapPinned,
        },
    ];

    return (
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-7 px-4 py-6 sm:px-8 sm:py-8">
            <Head title="LGU Dashboard" />
            <header className="relative isolate overflow-hidden rounded-3xl bg-brand-900 text-white shadow-card">
                {overview.photo && (
                    <img
                        src={overview.photo}
                        alt=""
                        className="absolute inset-y-0 right-0 -z-20 h-full w-full object-cover sm:w-3/5"
                    />
                )}
                {!overview.photo && (
                    <LandscapeScene banner className="absolute inset-0 -z-20" />
                )}
                <div
                    aria-hidden="true"
                    className={
                        overview.photo
                            ? 'absolute inset-0 -z-10 bg-linear-to-r from-brand-900 from-40% to-brand-900/30'
                            : 'absolute inset-0 -z-10 bg-linear-to-r from-brand-950/90 to-brand-950/60 sm:from-brand-950/85 sm:to-transparent sm:to-75%'
                    }
                />
                <div className="max-w-3xl p-6 sm:p-10 lg:p-12">
                    <p className="flex items-center gap-2 text-sm font-medium text-sun-300">
                        <MapPinned className="size-4" aria-hidden="true" />
                        {overview.province}
                    </p>
                    <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-5xl">
                        {overview.name} Tourism Dashboard
                    </h1>
                    <Link
                        href={explore({ query: { lgu: overview.id } })}
                        className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-sun-600 px-5 text-sm font-semibold transition-colors hover:bg-sun-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                    >
                        View public LGU page{' '}
                        <ArrowUpRight className="size-4" aria-hidden="true" />
                    </Link>
                </div>
            </header>
            <dl
                aria-label="Tourism overview"
                className="grid gap-3 sm:grid-cols-3"
            >
                {counts.map(({ label, period, value, icon: Icon }) => (
                    <div
                        key={label}
                        className="rounded-2xl border bg-card p-5 shadow-card"
                    >
                        <dt className="flex items-center gap-3 text-sm font-medium text-muted-foreground">
                            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sun-100 text-sun-700 dark:bg-sun-900/50 dark:text-sun-200">
                                <Icon className="size-5" aria-hidden="true" />
                            </span>
                            {label}
                        </dt>
                        <dd className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                            <span className="font-heading text-4xl font-bold tracking-tight tabular-nums">
                                {value.toLocaleString()}
                            </span>
                            {period && (
                                <span className="text-sm text-muted-foreground">
                                    {period}
                                </span>
                            )}
                        </dd>
                    </div>
                ))}
            </dl>
            <VisitForecastChart
                {...overview.visitForecast}
                capacityFlags={overview.capacityFlags}
            />
            <Panel title="Monthly Guest Arrivals">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <p className="text-muted-foreground">
                        Recorded enterprise arrivals over six months.{' '}
                        {overview.month} is month to date.
                    </p>
                    <Link
                        className="font-medium text-primary underline-offset-4 hover:underline"
                        href={enterpriseArrivals()}
                    >
                        View enterprise report
                    </Link>
                </div>
                <ul
                    aria-label="Guest arrivals by month"
                    className="grid grid-cols-6 gap-1.5 sm:gap-4"
                >
                    {overview.arrivalTrend.map(({ month, arrivals }, index) => (
                        <li
                            key={month}
                            className="flex min-w-0 flex-col text-center text-xs"
                        >
                            <span className="sr-only">{month}: </span>
                            <div className="flex h-32 flex-col items-center justify-end gap-1 border-b sm:h-40">
                                <span
                                    className="max-w-full truncate font-semibold tabular-nums"
                                    title={arrivals.toLocaleString()}
                                >
                                    {arrivals.toLocaleString()}
                                </span>
                                <span
                                    aria-hidden="true"
                                    className={
                                        index ===
                                        overview.arrivalTrend.length - 1
                                            ? 'w-2/3 max-w-24 rounded-t-md bg-chart-2'
                                            : 'w-2/3 max-w-24 rounded-t-md bg-chart-1'
                                    }
                                    style={{
                                        height: `${(arrivals / peakArrivals) * 75}%`,
                                    }}
                                />
                            </div>
                            <span
                                aria-hidden="true"
                                className="mt-2 whitespace-nowrap text-muted-foreground"
                            >
                                {month.slice(0, 3)}
                                <span className="block sm:inline">
                                    {' '}
                                    {month.slice(-4)}
                                </span>
                            </span>
                        </li>
                    ))}
                </ul>
            </Panel>
            {groups.map(({ label, items }) => (
                <section key={label}>
                    <h2 className="mb-3 text-xl font-bold tracking-tight">
                        {label}
                    </h2>
                    <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                        {items.map(
                            ({ title, description, href, icon: Icon }) => (
                                <li key={title}>
                                    <Link
                                        href={href}
                                        className="group flex h-full items-start gap-3 rounded-2xl border bg-card p-5 shadow-card transition-[border-color,box-shadow] hover:border-primary/50 hover:shadow-lift focus-visible:outline-2 focus-visible:outline-primary"
                                    >
                                        {Icon && (
                                            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                                                <Icon
                                                    className="size-5"
                                                    aria-hidden="true"
                                                />
                                            </span>
                                        )}
                                        <div className="min-w-0 flex-1">
                                            <h3 className="font-semibold">
                                                {title}
                                            </h3>
                                            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                                                {description}
                                            </p>
                                        </div>
                                        <ArrowRight
                                            className="mt-1 size-4 shrink-0 text-primary transition-transform group-hover:translate-x-0.5"
                                            aria-hidden="true"
                                        />
                                    </Link>
                                </li>
                            ),
                        )}
                    </ul>
                </section>
            ))}
        </div>
    );
}
