import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';
import {
    ChevronLeft,
    ChevronRight,
    Eye,
    MousePointerClick,
    UserRoundCheck,
    UsersRound,
    type LucideIcon,
} from 'lucide-react';
import { EmptyState, Panel } from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import { dashboard } from '@/routes';
import type { Paginated } from '@/types/tenancy';

export type WebsiteTrafficData = {
    week: string;
    label: string;
    previousWeek: string;
    nextWeek: string | null;
    days: {
        date: string;
        day: string;
        visitors: number;
        pageViews: number;
    }[];
    totals: {
        visitors: number;
        pageViews: number;
        actions: number;
        signedInUsers: number;
    };
    activity: Paginated<{
        id: number;
        time: string;
        visitor: string | null;
        guestId: string;
        activity: string;
        path: string;
        device: string;
        ipAddress: string | null;
    }>;
};

const number = new Intl.NumberFormat('en-PH');
const dayName = new Intl.DateTimeFormat('en-PH', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
});
const timeFormat = new Intl.DateTimeFormat('en-PH', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Manila',
});

// Week and page changes reload only this section, so they don't count as new dashboard visits.
const partial: {
    only: string[];
    preserveScroll: boolean;
    preserveState: boolean;
} = {
    only: ['websiteTraffic'],
    preserveScroll: true,
    preserveState: true,
};

function WeekButton({
    week,
    children,
}: {
    week: string | null;
    children: ReactNode;
}) {
    return week ? (
        <Button variant="outline" size="sm" asChild>
            <Link href={dashboard({ query: { week } })} {...partial}>
                {children}
            </Link>
        </Button>
    ) : (
        <Button variant="outline" size="sm" disabled>
            {children}
        </Button>
    );
}

function WeeklyVisitorsChart({ days }: Pick<WebsiteTrafficData, 'days'>) {
    const peak = Math.max(1, ...days.map(({ visitors }) => visitors));

    return (
        <ul
            aria-label="Unique visitors per day"
            className="grid grid-cols-7 gap-1.5 sm:gap-4"
        >
            {days.map(({ date, day, visitors, pageViews }) => {
                const fullDay = dayName.format(new Date(`${date}T00:00:00Z`));

                return (
                    <li
                        key={date}
                        className="group relative flex min-w-0 flex-col text-center text-xs"
                    >
                        <span className="sr-only">
                            {fullDay}: {number.format(visitors)} visitors,{' '}
                            {number.format(pageViews)} page views
                        </span>
                        <div
                            aria-hidden="true"
                            className="flex h-40 flex-col items-center justify-end gap-1 border-b sm:h-48"
                        >
                            <span className="max-w-full truncate font-semibold tabular-nums">
                                {number.format(visitors)}
                            </span>
                            <span
                                className="w-2/3 max-w-16 rounded-t-[4px] bg-chart-1 transition-opacity group-hover:opacity-80"
                                style={{
                                    height: `${visitors === 0 ? 0 : Math.max(2, (visitors / peak) * 78)}%`,
                                }}
                            />
                        </div>
                        <span
                            aria-hidden="true"
                            className="mt-2 text-muted-foreground"
                        >
                            {day}
                        </span>
                        <span
                            aria-hidden="true"
                            className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden w-max -translate-x-1/2 rounded-md border bg-popover px-2.5 py-1.5 text-left text-popover-foreground shadow-md group-hover:block"
                        >
                            <span className="block font-semibold">
                                {fullDay}
                            </span>
                            <span className="block tabular-nums">
                                {number.format(visitors)} visitors
                            </span>
                            <span className="block text-muted-foreground tabular-nums">
                                {number.format(pageViews)} page views
                            </span>
                        </span>
                    </li>
                );
            })}
        </ul>
    );
}

export default function WebsiteTraffic({
    traffic,
}: {
    traffic: WebsiteTrafficData;
}) {
    const { totals, activity } = traffic;
    const stats: { label: string; value: number; icon: LucideIcon }[] = [
        { label: 'Unique visitors', value: totals.visitors, icon: UsersRound },
        { label: 'Page views', value: totals.pageViews, icon: Eye },
        {
            label: 'Signed-in users',
            value: totals.signedInUsers,
            icon: UserRoundCheck,
        },
        {
            label: 'Actions taken',
            value: totals.actions,
            icon: MousePointerClick,
        },
    ];

    return (
        <Panel
            title="Website Visitors"
            description="Guests and signed-in users counted once per browser each day. Times are Philippine time."
            actions={
                <div className="flex items-center gap-2">
                    <WeekButton week={traffic.previousWeek}>
                        <ChevronLeft aria-hidden="true" />
                        <span className="sr-only">Previous week</span>
                    </WeekButton>
                    <span className="min-w-36 text-center text-sm font-medium tabular-nums">
                        {traffic.label}
                    </span>
                    <WeekButton week={traffic.nextWeek}>
                        <ChevronRight aria-hidden="true" />
                        <span className="sr-only">Next week</span>
                    </WeekButton>
                </div>
            }
        >
            <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {stats.map(({ label, value, icon: Icon }) => (
                    <div key={label} className="rounded-xl border p-4">
                        <dt className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Icon className="size-4" aria-hidden="true" />
                            {label}
                        </dt>
                        <dd className="mt-1.5 font-heading text-2xl font-bold tabular-nums">
                            {number.format(value)}
                        </dd>
                    </div>
                ))}
            </dl>

            <h3 className="mt-6 mb-4 text-sm font-semibold">
                Unique visitors per day
            </h3>
            <WeeklyVisitorsChart days={traffic.days} />

            <h3 className="mt-8 mb-2 text-sm font-semibold">
                What visitors did
            </h3>
            {activity.data.length > 0 ? (
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <caption className="sr-only">
                            Website activity for {traffic.label}
                        </caption>
                        <thead className="text-muted-foreground">
                            <tr>
                                {[
                                    'Time',
                                    'Visitor',
                                    'Activity',
                                    'Page',
                                    'Device',
                                    'IP Address',
                                ].map((heading) => (
                                    <th
                                        key={heading}
                                        scope="col"
                                        className="p-3 font-medium whitespace-nowrap"
                                    >
                                        {heading}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {activity.data.map((visit) => (
                                <tr key={visit.id} className="border-t">
                                    <td className="p-3 whitespace-nowrap tabular-nums">
                                        <time dateTime={visit.time}>
                                            {timeFormat.format(
                                                new Date(visit.time),
                                            )}
                                        </time>
                                    </td>
                                    <td className="p-3 whitespace-nowrap">
                                        {visit.visitor ?? (
                                            <span className="text-muted-foreground">
                                                Guest #{visit.guestId}
                                            </span>
                                        )}
                                    </td>
                                    <td className="p-3">{visit.activity}</td>
                                    <td className="max-w-56 truncate p-3 font-mono text-xs">
                                        <span title={visit.path}>
                                            {visit.path}
                                        </span>
                                    </td>
                                    <td className="p-3">{visit.device}</td>
                                    <td className="p-3 font-mono text-xs">
                                        {visit.ipAddress ?? '—'}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                <EmptyState>No website visits recorded this week.</EmptyState>
            )}
            <nav
                aria-label="Website activity pages"
                className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4"
            >
                <span className="text-sm text-muted-foreground tabular-nums">
                    {number.format(activity.total)}{' '}
                    {activity.total === 1 ? 'activity' : 'activities'}
                    {activity.last_page > 1 &&
                        ` · Page ${activity.current_page} of ${activity.last_page}`}
                </span>
                {activity.last_page > 1 && (
                    <div className="flex gap-2">
                        {[
                            {
                                url: activity.prev_page_url,
                                label: 'Previous',
                                icon: ChevronLeft,
                            },
                            {
                                url: activity.next_page_url,
                                label: 'Next',
                                icon: ChevronRight,
                            },
                        ].map(({ url, label, icon: Icon }) =>
                            url ? (
                                <Button
                                    key={label}
                                    variant="outline"
                                    size="sm"
                                    asChild
                                >
                                    <Link href={url} {...partial}>
                                        {label === 'Previous' && (
                                            <Icon aria-hidden="true" />
                                        )}
                                        {label}
                                        {label === 'Next' && (
                                            <Icon aria-hidden="true" />
                                        )}
                                    </Link>
                                </Button>
                            ) : (
                                <Button
                                    key={label}
                                    variant="outline"
                                    size="sm"
                                    disabled
                                >
                                    {label}
                                </Button>
                            ),
                        )}
                    </div>
                )}
            </nav>
        </Panel>
    );
}
