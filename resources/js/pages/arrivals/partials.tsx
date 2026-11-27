import { Link, useForm, usePage } from '@inertiajs/react';
import { Panel, Pager, Field, ErrorList } from '@/components/registry-ui';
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
            aria-label="Arrival data"
            className="flex flex-wrap gap-4 text-sm underline"
        >
            {tenancy.canManageArrivals && (
                <>
                    <Link href={arrivals.index()}>Observations</Link>
                    <Link href={sources.index()}>Sources and dictionary</Link>
                    <Link href={imports.index()}>Bulk imports</Link>
                    <Link href={reports.index()}>LGU / enterprise report</Link>
                </>
            )}
            {tenancy.canReviewArrivals && (
                <Link href={arrivals.queue()}>Review queue</Link>
            )}
            {tenancy.canReviewArrivals && tenancy.canManageArrivals && (
                <Link href={sharing.index()}>Reporting grants</Link>
            )}
            {tenancy.canViewArrivalAggregates && (
                <Link href={reports.aggregate()}>Authorized aggregates</Link>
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
                            <th className="p-2">Metric / reporting entity</th>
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
                                        {row.metric.name} v{row.metric.version}
                                    </Link>
                                    <p>
                                        {row.reporting_unit}
                                        {row.listing_id
                                            ? ' #' + row.listing_id
                                            : ''}{' '}
                                        · {row.visitor_origin}
                                    </p>
                                    {row.organization && (
                                        <p>{row.organization.name}</p>
                                    )}
                                </td>
                                <td className="p-2">
                                    {row.period_start.slice(0, 10)} –{' '}
                                    {row.period_end.slice(0, 10)}
                                    <p>{row.grain}</p>
                                </td>
                                <td className="p-2">
                                    {row.value.toLocaleString()}{' '}
                                    {row.metric.unit}
                                </td>
                                <td className="p-2">
                                    {row.status}
                                    <p>{row.quality_flags.join(', ')}</p>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {data.data.length === 0 && (
                <p className="py-4 text-muted-foreground">
                    No observations in this scope.
                </p>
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
                label="Period starts on or after"
                type="date"
                value={form.data.start}
                onChange={(e) => form.setData('start', e.target.value)}
            />
            <Field
                id="report-end"
                label="Period ends on or before"
                type="date"
                value={form.data.end}
                onChange={(e) => form.setData('end', e.target.value)}
            />
            <Button disabled={form.processing}>Apply dates</Button>
            <ErrorList errors={form.errors} />
        </form>
    );
}
export function ReportDescription({ group }: { group: ReportDimensions }) {
    return (
        <div className="mb-4 space-y-2 text-sm">
            <p>
                {group.reporting_unit} · {group.entity} · {group.origin} ·{' '}
                {group.grain} · version {group.version}
            </p>
            <p>Method: {group.methodology}</p>
            <p>Coverage: {group.coverage}</p>
            <p>Source authority: {group.authority_status}</p>
            <p className="font-medium">
                {group.total === null
                    ? 'Total unavailable'
                    : group.total.toLocaleString() + ' ' + group.unit}
            </p>
            <p className="text-muted-foreground">{group.caveat}</p>
        </div>
    );
}
