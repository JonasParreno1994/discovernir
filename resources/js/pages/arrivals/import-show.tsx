import { formatUiLabel } from '@/lib/utils';
import { Link, useForm } from '@inertiajs/react';
import {
    RegistryPage,
    Panel,
    Field,
    ErrorList,
} from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import * as routes from '@/routes/arrival-imports';
import { ArrivalNav } from './partials';
import type { Batch, ImportRow } from '@/types/arrivals';
export default function ImportPreview({
    batch,
    rows,
    row_count,
    page,
    preview_hash,
    permissions,
}: {
    batch: Batch;
    rows: ImportRow[];
    row_count: number;
    page: number;
    preview_hash: string;
    permissions: { commit: boolean; reverse: boolean };
}) {
    const commit = useForm({ preview_hash });
    const reverse = useForm({ reason: '' });
    return (
        <RegistryPage
            title={`Import #${batch.id} · ${formatUiLabel(batch.status)}`}
            description={
                row_count +
                ' rows · ' +
                batch.error_count +
                ' invalid rows. Validation is repeated at commit; nothing is approved automatically.'
            }
        >
            <ArrivalNav />
            {batch.status === 'preview' && permissions.commit && (
                <Panel title="Commit Validated Observations">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            commit.post(routes.commit(batch.id).url);
                        }}
                    >
                        <p className="mb-3 text-sm">
                            Every row must pass. Committing submits the
                            observations to an independent LGU reviewer.
                        </p>
                        <ErrorList errors={commit.errors} />
                        <Button
                            className="mt-3"
                            disabled={
                                commit.processing || batch.error_count > 0
                            }
                        >
                            Commit And Submit For Review
                        </Button>
                    </form>
                </Panel>
            )}
            {batch.status === 'committed' && permissions.reverse && (
                <Panel title="Reverse The Entire Import">
                    <p className="mb-3 text-sm">
                        Reversal withdraws all batch observations and preserves
                        audit history. Records with active or approved
                        corrections must be reconciled individually.
                    </p>
                    <form
                        className="space-y-3"
                        onSubmit={(e) => {
                            e.preventDefault();
                            reverse.post(routes.reverse(batch.id).url);
                        }}
                    >
                        <Field
                            id="reversal-reason"
                            label="Reversal Reason"
                            minLength={10}
                            required
                            value={reverse.data.reason}
                            onChange={(e) =>
                                reverse.setData('reason', e.target.value)
                            }
                        />
                        <ErrorList errors={reverse.errors} />
                        <Button
                            variant="destructive"
                            disabled={reverse.processing}
                        >
                            Reverse Import
                        </Button>
                    </form>
                </Panel>
            )}
            <Panel title="Row Validation Preview">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead>
                            <tr>
                                <th className="p-2">CSV Line</th>
                                <th className="p-2">
                                    Metric / Entity / Origin
                                </th>
                                <th className="p-2">Period And Count</th>
                                <th className="p-2">Validation</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((r) => (
                                <tr className="border-t align-top" key={r.line}>
                                    <td className="p-2">{r.line}</td>
                                    <td className="p-2">
                                        {r.data.metric_code} v
                                        {r.data.metric_version}
                                        <p>
                                            {formatUiLabel(
                                                r.data.reporting_unit,
                                            )}{' '}
                                            {r.data.listing_id} ·{' '}
                                            {formatUiLabel(
                                                r.data.visitor_origin,
                                            )}
                                        </p>
                                    </td>
                                    <td className="p-2">
                                        {r.data.period_start} –{' '}
                                        {r.data.period_end}
                                        <p>
                                            {r.data.value} ·{' '}
                                            {formatUiLabel(r.data.grain)}
                                        </p>
                                    </td>
                                    <td className="p-2">
                                        {Object.entries(r.errors).map(
                                            ([field, errors]) => (
                                                <p
                                                    className="text-destructive"
                                                    key={field}
                                                >
                                                    {errors.join(' ')}
                                                </p>
                                            ),
                                        )}
                                        {r.quality_flags.map((f) => (
                                            <p key={f}>{f}</p>
                                        ))}
                                        {Object.keys(r.errors).length === 0 && (
                                            <p>Valid at preview</p>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <nav className="mt-4 flex gap-4" aria-label="Preview Rows">
                    {page > 1 && (
                        <Link
                            className="underline"
                            href={routes.show(batch.id, {
                                query: { page: page - 1 },
                            })}
                        >
                            Previous Rows
                        </Link>
                    )}
                    <span>
                        Page {page} of {Math.ceil(row_count / 50)}
                    </span>
                    {page * 50 < row_count && (
                        <Link
                            className="underline"
                            href={routes.show(batch.id, {
                                query: { page: page + 1 },
                            })}
                        >
                            Next Rows
                        </Link>
                    )}
                </nav>
            </Panel>
            {batch.reversal_reason && (
                <Panel title="Reversal Recorded">
                    <p>{batch.reversal_reason}</p>
                </Panel>
            )}
        </RegistryPage>
    );
}
