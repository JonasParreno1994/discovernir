import { formatUiLabel } from '@/lib/utils';
import { Link, useForm, usePage } from '@inertiajs/react';
import {
    EmptyState,
    ErrorList,
    Field,
    Pager,
    Panel,
    StatusBadge,
} from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import * as arrivals from '@/routes/arrivals';
import * as sources from '@/routes/arrival-sources';
import * as imports from '@/routes/arrival-imports';
import * as reports from '@/routes/arrival-reports';
import * as sharing from '@/routes/arrival-sharing';
import type { Observation, ReportDimensions } from '@/types/arrivals';
import type { Paginated } from '@/types/tenancy';
export function ArrivalNav() {
    const { tenancy } = usePage().props;
    return (
        <nav
            aria-label="Arrival Data"
            className="flex flex-wrap gap-4 text-sm underline"
        >
            {tenancy.canManageArrivals && (
                <>
                    <Link href={arrivals.index()}>Observations</Link>
                    <Link href={sources.index()}>Sources And Dictionary</Link>
                    <Link href={imports.index()}>Bulk Imports</Link>
                    <Link href={reports.index()}>LGU / Enterprise Report</Link>
                </>
            )}
            {tenancy.canReviewArrivals && (
                <Link href={arrivals.queue()}>Review Queue</Link>
            )}
            {tenancy.canReviewArrivals && tenancy.canManageArrivals && (
                <Link href={sharing.index()}>Reporting Grants</Link>
            )}
            {tenancy.canViewArrivalAggregates && (
                <Link href={reports.aggregate()}>Authorized Aggregates</Link>
            )}
        </nav>
    );
}
export function ObservationTable({ data }: { data: Paginated<Observation> }) {
    return (
        <Panel title="Observations">
            <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                    <thead>
                        <tr>
                            <th className="p-2">Metric / Reporting Entity</th>
                            <th className="p-2">Period</th>
                            <th className="p-2">Count</th>
                            <th className="p-2">State</th>
                        </tr>
                    </thead>
                    <tbody>
                        {data.data.map((row) => (
                            <tr key={row.id} className="border-t">
                                <td className="p-2">
                                    <Link
                                        className="underline"
                                        href={arrivals.show(row.id)}
                                    >
                                        {row.metric.name} V{row.metric.version}
                                    </Link>
                                    <p>
                                        {formatUiLabel(row.reporting_unit)}
                                        {row.listing_id
                                            ? ' #' + row.listing_id
                                            : ''}{' '}
                                        · {formatUiLabel(row.visitor_origin)}
                                    </p>
                                    {row.organization && (
                                        <p>{row.organization.name}</p>
                                    )}
                                </td>
                                <td className="p-2">
                                    {row.period_start.slice(0, 10)} –{' '}
                                    {row.period_end.slice(0, 10)}
                                    <p>{formatUiLabel(row.grain)}</p>
                                </td>
                                <td className="p-2">
                                    {row.value.toLocaleString()}{' '}
                                    {row.metric.unit}
                                </td>
                                <td className="p-2">
                                    <StatusBadge status={row.status}>
                                        {formatUiLabel(row.status)}
                                    </StatusBadge>
                                    <p>{row.quality_flags.join(', ')}</p>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {data.data.length === 0 && (
                <EmptyState className="my-2">
                    No observations in this scope.
                </EmptyState>
            )}
            <Pager data={data} />
        </Panel>
    );
}
export function ReportFilters({
    filters,
    aggregate = false,
}: {
    filters: { start: string; end: string };
    aggregate?: boolean;
}) {
    const form = useForm(filters);
    return (
        <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(e) => {
                e.preventDefault();
                form.get(
                    (aggregate ? reports.aggregate() : reports.index()).url,
                );
            }}
        >
            <Field
                id="report-start"
                label="Period Starts On Or After"
                type="date"
                value={form.data.start}
                onChange={(e) => form.setData('start', e.target.value)}
            />
            <Field
                id="report-end"
                label="Period Ends On Or Before"
                type="date"
                value={form.data.end}
                onChange={(e) => form.setData('end', e.target.value)}
            />
            <Button disabled={form.processing}>Apply Dates</Button>
            <ErrorList errors={form.errors} />
        </form>
    );
}
export function ReportDescription({ group }: { group: ReportDimensions }) {
    return (
        <div className="mb-4 space-y-2 text-sm">
            <p>
                {formatUiLabel(group.reporting_unit)} · {group.entity} ·{' '}
                {formatUiLabel(group.origin)} · {formatUiLabel(group.grain)} ·
                version {group.version}
            </p>
            <p>Method: {group.methodology}</p>
            <p>Coverage: {group.coverage}</p>
            <p>Source authority: {formatUiLabel(group.authority_status)}</p>
            <p className="font-medium">
                {group.total === null
                    ? 'Total unavailable'
                    : group.total.toLocaleString() + ' ' + group.unit}
            </p>
            <p className="text-muted-foreground">{group.caveat}</p>
        </div>
    );
}
