import { formatUiLabel } from '@/lib/utils';
import { Link, useForm } from '@inertiajs/react';
import {
    RegistryPage,
    Panel,
    Field,
    SelectField,
    ErrorList,
} from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import * as routes from '@/routes/arrivals';
import { ArrivalNav } from './partials';
import type { Observation, Source } from '@/types/arrivals';
type Props = {
    observation: Observation;
    permissions: {
        submit: boolean;
        review: boolean;
        correct: boolean;
        void: boolean;
    };
    sources: Pick<Source, 'id' | 'agency' | 'document_ref'>[];
    corrections: Pick<
        Observation,
        'id' | 'status' | 'revision' | 'value' | 'correction_reason'
    >[];
    history: {
        id: number;
        action: string;
        created_at: string;
        metadata: { reason?: string };
    }[];
};
export default function ObservationDetail(props: Props) {
    const r = props.observation;
    return (
        <RegistryPage
            title={r.metric.name + ' · Revision ' + r.revision}
            description={
                r.status +
                ' · ' +
                r.value.toLocaleString() +
                ' ' +
                r.metric.unit
            }
        >
            <ArrivalNav />
            <Panel title="Observation And Provenance">
                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                    <div>
                        <dt className="font-semibold">Reporting Entity</dt>
                        <dd>
                            {formatUiLabel(r.reporting_unit)}
                            {r.listing_id ? ' #' + r.listing_id : ''} ·{' '}
                            {formatUiLabel(r.visitor_origin)}
                        </dd>
                    </div>
                    <div>
                        <dt className="font-semibold">Period</dt>
                        <dd>
                            {r.period_start.slice(0, 10)} –{' '}
                            {r.period_end.slice(0, 10)} ·{' '}
                            {formatUiLabel(r.grain)}
                        </dd>
                    </div>
                    <div>
                        <dt className="font-semibold">
                            Definition V{r.metric.version}
                        </dt>
                        <dd>{r.metric.definition}</dd>
                    </div>
                    <div>
                        <dt className="font-semibold">Source Document</dt>
                        <dd>
                            {r.source.agency} — {r.source.document_ref} ·{' '}
                            {formatUiLabel(r.source.authority_status)} ·
                            collected {r.source.collected_at.slice(0, 10)}
                        </dd>
                    </div>
                    <div>
                        <dt className="font-semibold">Method</dt>
                        <dd>{r.source.methodology}</dd>
                    </div>
                    <div>
                        <dt className="font-semibold">Coverage</dt>
                        <dd>{r.source.coverage}</dd>
                    </div>
                    <div>
                        <dt className="font-semibold">Deduplication</dt>
                        <dd>
                            {r.source.deduplication_method ?? 'Not Documented'}
                        </dd>
                    </div>
                </dl>
                <p className="mt-4 text-sm">
                    Quality flags:{' '}
                    {r.quality_flags.join(', ') ||
                        'No automatic flags. Source review is still required.'}
                </p>
                {r.replaces_id && (
                    <p className="mt-3 text-sm">
                        <Link
                            className="underline"
                            href={routes.show(r.replaces_id)}
                        >
                            Previous Observation
                        </Link>{' '}
                        · {r.correction_reason}
                    </p>
                )}
                {r.review_notes && (
                    <p className="mt-3 text-sm">Review: {r.review_notes}</p>
                )}
                {r.void_reason && (
                    <p className="mt-3 text-sm">Withdrawal: {r.void_reason}</p>
                )}
            </Panel>
            {props.permissions.submit && (
                <SubmitForm key={'submit-' + r.lock_version} record={r} />
            )}
            {props.permissions.review && (
                <ReviewForm key={'review-' + r.lock_version} record={r} />
            )}
            {props.permissions.correct && (
                <CorrectionForm
                    key={'correct-' + r.lock_version}
                    record={r}
                    sources={props.sources}
                />
            )}
            {props.permissions.void && (
                <VoidForm key={'void-' + r.lock_version} record={r} />
            )}
            <Panel title="Revision History">
                <ul className="space-y-2 text-sm">
                    {props.corrections.map((c) => (
                        <li key={c.id}>
                            <Link
                                className="underline"
                                href={routes.show(c.id)}
                            >
                                Revision {c.revision} · {c.value} ·{' '}
                                {formatUiLabel(c.status)}
                            </Link>
                            <p>{c.correction_reason}</p>
                        </li>
                    ))}
                </ul>
                <ol className="mt-4 space-y-2 text-sm">
                    {props.history.map((h) => (
                        <li key={h.id}>
                            {h.action} ·{' '}
                            {h.created_at.slice(0, 19).replace('T', ' ')}
                            {h.metadata.reason && <p>{h.metadata.reason}</p>}
                        </li>
                    ))}
                </ol>
            </Panel>
        </RegistryPage>
    );
}
function SubmitForm({ record }: { record: Observation }) {
    const form = useForm({ lock_version: record.lock_version });
    return (
        <Panel title="Submit For Independent Review">
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post(routes.submit(record.id).url);
                }}
            >
                <ErrorList errors={form.errors} />
                <Button className="mt-3" disabled={form.processing}>
                    Submit Observation
                </Button>
            </form>
        </Panel>
    );
}
function ReviewForm({ record }: { record: Observation }) {
    const form = useForm({
        lock_version: record.lock_version,
        decision: 'approve',
        reason: '',
        verification_confirmed: false,
    });
    return (
        <Panel title="Independent LGU Review">
            <form
                className="space-y-4"
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post(routes.review(record.id).url);
                }}
            >
                <SelectField
                    id="decision"
                    label="Decision"
                    value={form.data.decision}
                    onChange={(e) => form.setData('decision', e.target.value)}
                >
                    <option value="approve">Approve</option>
                    <option value="reject">Reject For Correction</option>
                </SelectField>
                <Field
                    id="review-reason"
                    label="Review Findings / Reconciliation Notes"
                    required
                    minLength={10}
                    value={form.data.reason}
                    onChange={(e) => form.setData('reason', e.target.value)}
                />
                <label className="flex items-start gap-3 text-sm">
                    <input
                        type="checkbox"
                        className="mt-1"
                        checked={form.data.verification_confirmed}
                        onChange={(e) =>
                            form.setData(
                                'verification_confirmed',
                                e.target.checked,
                            )
                        }
                    />
                    I checked the source document, metric, entity, reporting
                    coverage, deduplication where required, and every quality
                    flag.
                </label>
                <ErrorList errors={form.errors} />
                <Button disabled={form.processing}>
                    Record Review Decision
                </Button>
            </form>
        </Panel>
    );
}
function CorrectionForm({
    record,
    sources,
}: {
    record: Observation;
    sources: Props['sources'];
}) {
    const form = useForm({
        lock_version: record.lock_version,
        value: String(record.value),
        source_id: String(record.source.id),
        reason: '',
    });
    return (
        <Panel title="Draft A Correction">
            <p className="mb-4 text-sm text-muted-foreground">
                The reporting identity and period stay fixed. An approved count
                remains active until the correction is approved. To change the
                entity, metric or period, withdraw the incorrect record and
                create a new one.
            </p>
            <form
                className="space-y-4"
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post(routes.correct(record.id).url);
                }}
            >
                <Field
                    id="correct-value"
                    label="Corrected Count"
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={form.data.value}
                    onChange={(e) => form.setData('value', e.target.value)}
                />
                <SelectField
                    id="correct-source"
                    label="Evidence Source"
                    value={form.data.source_id}
                    onChange={(e) => form.setData('source_id', e.target.value)}
                >
                    {sources.map((s) => (
                        <option key={s.id} value={s.id}>
                            {s.agency} — {s.document_ref}
                        </option>
                    ))}
                </SelectField>
                <Field
                    id="correction-reason"
                    label="Why Is This Correction Necessary?"
                    required
                    minLength={10}
                    value={form.data.reason}
                    onChange={(e) => form.setData('reason', e.target.value)}
                />
                <ErrorList errors={form.errors} />
                <Button disabled={form.processing}>
                    Save Correction Draft
                </Button>
            </form>
        </Panel>
    );
}
function VoidForm({ record }: { record: Observation }) {
    const form = useForm({ lock_version: record.lock_version, reason: '' });
    return (
        <Panel title="Withdraw An Incorrect Observation">
            <form
                className="space-y-4"
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post(routes.voidMethod(record.id).url);
                }}
            >
                <Field
                    id="void-reason"
                    label="Withdrawal Reason"
                    required
                    minLength={10}
                    value={form.data.reason}
                    onChange={(e) => form.setData('reason', e.target.value)}
                />
                <ErrorList errors={form.errors} />
                <Button variant="destructive" disabled={form.processing}>
                    Withdraw From Reports
                </Button>
            </form>
        </Panel>
    );
}
