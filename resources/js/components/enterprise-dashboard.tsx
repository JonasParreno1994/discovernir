import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    BedDouble,
    CalendarClock,
    ClipboardList,
    Globe2,
    LogIn,
    Users,
} from 'lucide-react';
import CheckInDialog from '@/components/enterprise-check-in-dialog';
import { cn } from '@/lib/utils';
import { index as catalog } from '@/routes/catalog';
import { index as applications } from '@/routes/enterprise';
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
    const { flash } = usePage().props;
    const tools = [
        ...(tenancy.canRecordGuestVisits
            ? [
                  {
                      title: 'Guest Register',
                      description: 'Review visits and record guest departures.',
                      href: guestVisits(),
                      icon: Users,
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
            <header className="flex flex-col gap-6 rounded-2xl bg-linear-to-br from-teal-950 to-teal-800 px-6 py-8 text-white sm:p-9 lg:flex-row lg:items-end lg:justify-between">
                <div className="min-w-0">
                    <p className="text-sm font-medium text-teal-100">
                        Tourism Enterprise Dashboard
                    </p>
                    <h1 className="mt-2 font-serif text-3xl leading-tight wrap-anywhere sm:text-5xl">
                        {enterprise.name}
                    </h1>
                    {activity && (
                        <p className="mt-3 text-sm text-teal-100">
                            {activity.date} · PHT
                        </p>
                    )}
                </div>
                {tenancy.canRecordGuestVisits && (
                    <CheckInDialog className="h-11 shrink-0 bg-white text-teal-950 hover:bg-teal-50 focus-visible:ring-teal-200" />
                )}
            </header>

            {flash.success && (
                <p role="status" className="rounded-lg border bg-card p-3">
                    {flash.success}
                </p>
            )}
            {flash.error && (
                <p role="alert" className="text-destructive">
                    {flash.error}
                </p>
            )}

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
                            className="relative rounded-xl border bg-card px-5 py-4"
                        >
                            <dt className="pr-8 text-sm text-muted-foreground">
                                {label}
                            </dt>
                            <dd className="mt-2 text-3xl font-semibold tabular-nums">
                                {value.toLocaleString('en-PH')}
                            </dd>
                            <Icon
                                aria-hidden="true"
                                className="absolute top-4 right-5 size-5 text-teal-700 dark:text-teal-300"
                            />
                        </div>
                    ))}
                </dl>
            )}

            {tools.length > 0 && (
                <section aria-labelledby="enterprise-tools">
                    <h2
                        id="enterprise-tools"
                        className="mb-3 text-lg font-semibold"
                    >
                        Enterprise Tools
                    </h2>
                    <div className="grid gap-3 sm:grid-cols-2">
                        {tools.map(
                            ({ title, description, href, icon: Icon }) => (
                                <Link
                                    key={title}
                                    href={href}
                                    className="group flex items-start gap-4 rounded-xl border bg-card p-4 transition-colors hover:border-teal-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 sm:p-5"
                                >
                                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-200">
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
                                        className="mt-1 size-4 shrink-0 text-muted-foreground group-hover:text-teal-700 dark:group-hover:text-teal-300"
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
                className="flex flex-wrap gap-x-6 gap-y-3 border-t pt-4 text-sm"
            >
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
