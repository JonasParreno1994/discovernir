import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import CheckInDialog from '@/components/enterprise-check-in-dialog';
import { Pager, Panel, RegistryPage } from '@/components/registry-ui';
import {
    originDescription,
    type TouristOrigin,
} from '@/components/tourist-origin-fields';
import { Button } from '@/components/ui/button';
import { index as arrivalSummary } from '@/routes/enterprise/arrival-summary';
import { checkout } from '@/routes/enterprise/guest-visits';
import type { Paginated } from '@/types/tenancy';

type Visit = {
    id: number;
    guest: string;
    origin: TouristOrigin;
    visitedAt: string;
    partySize: number;
    companionNames: string[] | null;
    visitType: 'overnight' | 'day_tour' | null;
    checkedOutAt: string | null;
};

const visitLabels = { overnight: 'Overnight', day_tour: 'Day Tour' };

export default function GuestVisits({
    enterprise,
    arrivals,
    visits,
}: {
    enterprise: string;
    arrivals: { today: number; total: number };
    visits: Paginated<Visit>;
}) {
    const [checkingOut, setCheckingOut] = useState<number | null>(null);

    return (
        <RegistryPage
            title="Guest Check-in"
            description={enterprise}
            actions={<CheckInDialog />}
        >
            <Panel
                title="Tourist Arrivals"
                actions={
                    <Button asChild variant="outline">
                        <Link href={arrivalSummary()}>
                            View Arrival Summary
                        </Link>
                    </Button>
                }
            >
                <dl className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-lg border p-4">
                        <dt className="text-sm text-muted-foreground">
                            Guests Arrived Today (PHT)
                        </dt>
                        <dd className="mt-1 text-2xl font-semibold tabular-nums">
                            {arrivals.today.toLocaleString('en-PH')}
                        </dd>
                    </div>
                    <div className="rounded-lg border p-4">
                        <dt className="text-sm text-muted-foreground">
                            Total Guest Arrivals
                        </dt>
                        <dd className="mt-1 text-2xl font-semibold tabular-nums">
                            {arrivals.total.toLocaleString('en-PH')}
                        </dd>
                    </div>
                </dl>
            </Panel>
            <Panel title="Arrival Log">
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[56rem] text-left text-sm">
                        <caption className="sr-only">
                            Enterprise arrival log
                        </caption>
                        <thead className="border-b bg-muted/50">
                            <tr>
                                <th scope="col" className="p-3">
                                    Lead Guest
                                </th>
                                <th scope="col" className="p-3">
                                    Guest Count
                                </th>
                                <th scope="col" className="p-3">
                                    Check-in Date and Time (PHT)
                                </th>
                                <th scope="col" className="p-3">
                                    Registered Origin
                                </th>
                                <th scope="col" className="p-3">
                                    Visit Type
                                </th>
                                <th scope="col" className="p-3">
                                    Registered Companions
                                </th>
                                <th scope="col" className="p-3">
                                    Checkout (PHT)
                                </th>
                                <th scope="col" className="p-3">
                                    Actions
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {visits.data.length === 0 && (
                                <tr>
                                    <td
                                        colSpan={8}
                                        className="p-3 text-muted-foreground"
                                    >
                                        No guest visits recorded yet.
                                    </td>
                                </tr>
                            )}
                            {visits.data.map((visit) => (
                                <tr key={visit.id} className="align-top">
                                    <th
                                        scope="row"
                                        className="p-3 font-medium wrap-anywhere"
                                    >
                                        {visit.guest}
                                    </th>
                                    <td className="p-3 tabular-nums">
                                        {visit.partySize}
                                    </td>
                                    <td className="p-3 whitespace-nowrap">
                                        {visit.visitedAt}
                                    </td>
                                    <td className="p-3 wrap-anywhere">
                                        {originDescription(visit.origin)}
                                    </td>
                                    <td className="p-3">
                                        {visit.visitType
                                            ? visitLabels[visit.visitType]
                                            : 'Not recorded'}
                                    </td>
                                    <td className="p-3 wrap-anywhere">
                                        {visit.companionNames?.join(', ') ||
                                            (visit.companionNames
                                                ? 'None'
                                                : 'Not recorded')}
                                    </td>
                                    <td className="p-3 whitespace-nowrap">
                                        {visit.checkedOutAt ??
                                            (visit.visitType
                                                ? 'Checked in'
                                                : 'Not recorded')}
                                    </td>
                                    <td className="p-3">
                                        {visit.visitType &&
                                            !visit.checkedOutAt && (
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    disabled={
                                                        checkingOut !== null
                                                    }
                                                    aria-label={`Check out ${visit.guest}`}
                                                    onClick={() => {
                                                        setCheckingOut(
                                                            visit.id,
                                                        );
                                                        router.patch(
                                                            checkout(visit.id)
                                                                .url,
                                                            {},
                                                            {
                                                                preserveScroll: true,
                                                                onFinish: () =>
                                                                    setCheckingOut(
                                                                        null,
                                                                    ),
                                                            },
                                                        );
                                                    }}
                                                >
                                                    {checkingOut === visit.id
                                                        ? 'Checking Out…'
                                                        : 'Check Out'}
                                                </Button>
                                            )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {visits.last_page > 1 && (
                    <Pager
                        data={visits}
                        label="Recorded guest pages"
                        preserveScroll
                    />
                )}
            </Panel>
        </RegistryPage>
    );
}
