import { Head, Link } from '@inertiajs/react';
import {
    ArrowRight,
    BedDouble,
    CalendarClock,
    ChartNoAxesColumn,
    ClipboardList,
    Globe2,
    LogIn,
    Users,
} from 'lucide-react';
import LandscapeScene from '@/components/landscape-scene';
import CheckInDialog from '@/components/enterprise-check-in-dialog';
import { cn } from '@/lib/utils';
import { index as catalog } from '@/routes/catalog';
import { index as applications } from '@/routes/enterprise';
import { index as arrivalSummary } from '@/routes/enterprise/arrival-summary';
import { index as guestVisits } from '@/routes/enterprise/guest-visits';
import { index as offers } from '@/routes/enterprise/offers';
import { edit as pageSettings } from '@/routes/enterprise/page';
import { index as members } from '@/routes/members';
import type { MembershipChoice, Tenancy } from '@/types/tenancy';

export type EnterpriseActivity = {
    date: string;
    arrivals: number;
    checkedIn: number;
    pendingReservations: number | null;
};

export default function EnterpriseDashboard({
    activity,
    enterprise,
    tenancy,
}: {
    activity: EnterpriseActivity | null;
    enterprise: MembershipChoice;
    tenancy: Tenancy;
}) {
    const tools = [
        ...(tenancy.canRecordGuestVisits
            ? [
                  {
                      title: 'Guest Register',
                      description: 'Review visits and record guest departures.',
                      href: guestVisits(),
                      icon: Users,
                  },
                  {
                      title: 'Tourist Arrival Summary',
                      description: 'View and export daily tourist arrivals.',
                      href: arrivalSummary(),
                      icon: ChartNoAxesColumn,
                  },
              ]
            : []),
        ...(tenancy.canManageEnterpriseOffers
            ? [
                  {
                      title: 'Rooms, Services & Reservations',
                      description:
                          'Manage rooms, services, rates, and booking requests.',
                      href: offers(),
                      icon: BedDouble,
                  },
                  {
                      title: 'Public Profile',
                      description:
                          'Edit the photos and property details visitors see.',
                      href: pageSettings(),
                      icon: Globe2,
                  },
              ]
            : []),
        ...(tenancy.catalogKind === 'enterprise' &&
        !tenancy.canManageEnterpriseOffers
            ? [
                  {
                      title: 'Enterprise Catalog',
                      description:
                          'Browse rooms and services and track your listing’s LGU review.',
                      href: catalog('enterprise'),
                      icon: ClipboardList,
                  },
              ]
            : []),
    ];
    const metrics = activity
        ? [
              {
                  label: 'Guest arrivals today',
                  value: activity.arrivals,
                  icon: LogIn,
              },
              {
                  label: 'Guests checked in',
                  value: activity.checkedIn,
                  icon: Users,
              },
              ...(activity.pendingReservations === null
                  ? []
                  : [
                        {
                            label: 'Pending reservations',
                            value: activity.pendingReservations,
                            icon: CalendarClock,
                        },
                    ]),
          ]
        : [];

    return (
        <div className="mx-auto grid w-full max-w-6xl gap-8 p-4 sm:p-6 lg:p-8">
            <Head title="Tourism Enterprise Dashboard" />
            <header className="relative isolate flex flex-col gap-6 overflow-hidden rounded-3xl bg-brand-900 px-6 py-9 text-white shadow-card sm:p-10 lg:flex-row lg:items-end lg:justify-between">
                <LandscapeScene banner className="absolute inset-0 -z-20" />
                <div
                    aria-hidden="true"
                    className="absolute inset-0 -z-10 bg-linear-to-r from-brand-950/90 to-brand-950/60 sm:from-brand-950/85 sm:to-transparent sm:to-75%"
                />
                <div className="min-w-0">
                    <p className="text-sm font-medium text-sun-300">
                        Tourism Enterprise Dashboard
                    </p>
                    <h1 className="mt-2 font-heading text-3xl leading-tight font-bold tracking-tight wrap-anywhere sm:text-5xl">
                        {enterprise.name}
                    </h1>
                    {activity && (
                        <p className="mt-3 text-sm text-brand-100">
                            {activity.date} · PHT
                        </p>
                    )}
                </div>
                {tenancy.canRecordGuestVisits && (
                    <CheckInDialog className="h-11 shrink-0 bg-sun-600 text-white hover:bg-sun-700 focus-visible:ring-white" />
                )}
            </header>

            {metrics.length > 0 && (
                <dl
                    className={cn(
                        'grid gap-3',
                        metrics.length === 3
                            ? 'sm:grid-cols-3'
                            : 'sm:grid-cols-2',
                    )}
                >
                    {metrics.map(({ label, value, icon: Icon }) => (
                        <div
                            key={label}
                            className="relative rounded-2xl border bg-card px-5 py-5 shadow-card"
                        >
                            <dt className="pr-12 text-sm font-medium text-muted-foreground">
                                {label}
                            </dt>
                            <dd className="mt-3 font-heading text-4xl font-bold tracking-tight tabular-nums">
                                {value.toLocaleString('en-PH')}
                            </dd>
                            <Icon
                                aria-hidden="true"
                                className="absolute top-4 right-4 size-10 rounded-xl bg-sun-100 p-2.5 text-sun-700 dark:bg-sun-900/50 dark:text-sun-200"
                            />
                        </div>
                    ))}
                </dl>
            )}

            {tools.length > 0 && (
                <section aria-labelledby="enterprise-tools">
                    <h2
                        id="enterprise-tools"
                        className="mb-3 text-xl font-bold tracking-tight"
                    >
                        Enterprise Tools
                    </h2>
                    <div className="grid gap-3 sm:grid-cols-2">
                        {tools.map(
                            ({ title, description, href, icon: Icon }) => (
                                <Link
                                    key={title}
                                    href={href}
                                    className="group flex items-start gap-4 rounded-2xl border bg-card p-4 shadow-card transition-[border-color,box-shadow] hover:border-primary/50 hover:shadow-lift focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 sm:p-5"
                                >
                                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                                        <Icon
                                            className="size-5"
                                            aria-hidden="true"
                                        />
                                    </span>
                                    <div className="flex-1">
                                        <h3 className="font-semibold">
                                            {title}
                                        </h3>
                                        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                                            {description}
                                        </p>
                                    </div>
                                    <ArrowRight
                                        className="mt-1 size-4 shrink-0 text-muted-foreground group-hover:text-brand-700 dark:group-hover:text-brand-300"
                                        aria-hidden="true"
                                    />
                                </Link>
                            ),
                        )}
                    </div>
                </section>
            )}
            <nav
                aria-label="Enterprise administration"
                className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border bg-card px-4 py-3 text-sm shadow-card"
            >
                <span className="font-semibold text-muted-foreground">
                    Administration
                </span>
                <Link
                    className="font-medium underline-offset-4 hover:underline"
                    href={applications()}
                >
                    My Enterprise Applications
                </Link>
                {tenancy.canManageMembers && (
                    <Link
                        className="font-medium underline-offset-4 hover:underline"
                        href={members(enterprise.organization_id)}
                    >
                        Members and Invitations
                    </Link>
                )}
            </nav>
        </div>
    );
}
