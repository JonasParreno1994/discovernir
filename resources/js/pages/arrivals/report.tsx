import { formatUiLabel } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import { RegistryPage, Panel } from '@/components/registry-ui';
import { show } from '@/routes/arrivals';
import { ArrivalNav, ReportFilters, ReportDescription } from './partials';
import type { ReportSeries } from '@/types/arrivals';
export default function ArrivalReport({
    filters,
    series,
    truncated,
    quality,
    caveat,
}: {
    filters: { start: string; end: string };
    series: ReportSeries[];
    truncated: boolean;
    quality: {
        statuses: Record<string, number>;
        flagged_verified: number;
        invalid_previews: number;
    };
    caveat: string;
}) {
    return (
        <RegistryPage
            title="Arrival Report And Data Quality"
            description={caveat}
        >
            <ArrivalNav />
            <ReportFilters filters={filters} />
            <Panel title="Quality Overview">
                <div className="flex flex-wrap gap-4 text-sm">
                    {Object.entries(quality.statuses).map(([status, count]) => (
                        <p key={status}>
                            {status}: {count}
                        </p>
                    ))}
                </div>
                <p className="mt-3 text-sm">
                    {quality.flagged_verified} approved observations carry
                    review flags. {quality.invalid_previews} validation previews
                    need reconciliation.
                </p>
            </Panel>
            {truncated && (
                <p role="alert" className="text-destructive">
                    More than 2,000 approved observations match. Narrow the
                    dates. Totals are withheld for this incomplete result.
                </p>
            )}
            {series.length === 0 && (
                <Panel title="No Approved Data">
                    <p>
                        No approved observations fall fully within this period.
                        This is missing evidence, not zero arrivals.
                    </p>
                </Panel>
            )}
            {series.map((s, i) => (
                <Panel title={s.metric} key={i}>
                    <ReportDescription group={s} />
                    {s.missing_periods ? (
                        <p className="mb-3 text-sm">
                            {s.missing_periods.reported} /{' '}
                            {s.missing_periods.expected} complete periods
                            reported ({s.missing_periods.percent ?? 0}%).{' '}
                            {s.missing_periods.count} missing periods
                            {s.missing_periods.examples.length > 0
                                ? ': ' + s.missing_periods.examples.join(', ')
                                : ''}
                            .
                        </p>
                    ) : (
                        <p className="mb-3 text-sm">
                            Completeness unavailable for a truncated result.
                        </p>
                    )}
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead>
                                <tr>
                                    <th className="p-2">Period</th>
                                    <th className="p-2">Count</th>
                                    <th className="p-2">Source / Quality</th>
                                </tr>
                            </thead>
                            <tbody>
                                {s.points.map((p) => (
                                    <tr className="border-t" key={p.id}>
                                        <td className="p-2">
                                            <Link
                                                className="underline"
                                                href={show(p.id)}
                                            >
                                                {p.start} – {p.end}
                                            </Link>
                                        </td>
                                        <td className="p-2">
                                            {p.value.toLocaleString()} {s.unit}
                                        </td>
                                        <td className="p-2">
                                            {p.source.agency} —{' '}
                                            {p.source.document_ref}
                                            <p>
                                                Collected{' '}
                                                {p.source.collected_at.slice(
                                                    0,
                                                    10,
                                                )}{' '}
                                                ·{' '}
                                                {formatUiLabel(
                                                    p.source.authority_status,
                                                )}
                                            </p>
                                            <p>{p.quality_flags.join(', ')}</p>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Panel>
            ))}
        </RegistryPage>
    );
}
