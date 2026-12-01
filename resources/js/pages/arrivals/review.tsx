import { router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import {
    ErrorList,
    Field,
    Panel,
    RegistryPage,
    SelectField,
} from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import { queue, reviewLgu } from '@/routes/arrivals';
import { ArrivalNav, ObservationTable } from './partials';
import type { Observation } from '@/types/arrivals';
import type { Paginated } from '@/types/tenancy';
export default function ArrivalReview({
    observations,
    lgus,
    selectedLgu,
    bulkReview,
}: {
    observations: Paginated<Observation>;
    lgus: { id: number; name: string }[];
    selectedLgu: number | null;
    bulkReview: { count: number; token: string } | null;
}) {
    const lgu = lgus.find(({ id }) => id === selectedLgu);

    return (
        <RegistryPage
            title="Arrival Review Queue"
            description="Review source documents, definitions, coverage and quality flags. Authors and submitters cannot approve their own observations."
        >
            <ArrivalNav />
            {lgus.length > 0 && (
                <div className="max-w-xs">
                    <SelectField
                        id="review-lgu"
                        label="Filter by LGU"
                        value={selectedLgu ?? ''}
                        onChange={(event) =>
                            router.get(
                                queue().url,
                                event.target.value
                                    ? { lgu: event.target.value }
                                    : {},
                            )
                        }
                    >
                        <option value="">All LGUs</option>
                        {lgus.map(({ id, name }) => (
                            <option key={id} value={id}>
                                {name}
                            </option>
                        ))}
                    </SelectField>
                </div>
            )}
            {lgu && bulkReview && (
                <LguReview key={lgu.id} lgu={lgu} batch={bulkReview} />
            )}
            <ObservationTable data={observations} />
        </RegistryPage>
    );
}

function LguReview({
    lgu,
    batch,
}: {
    lgu: { id: number; name: string };
    batch: { count: number; token: string };
}) {
    const [confirmation, setConfirmation] = useState<{
        decision: 'approve' | 'reject';
        token: string;
    } | null>(null);
    const form = useForm({ reason: '', verification_confirmed: false });
    const decision = confirmation?.decision ?? null;
    const queueChanged =
        confirmation !== null && confirmation.token !== batch.token;
    const label = decision === 'approve' ? 'Approve All' : 'Decline All';

    function choose(next: 'approve' | 'reject' | null) {
        form.reset();
        form.clearErrors();
        setConfirmation(next ? { decision: next, token: batch.token } : null);
    }

    return (
        <Panel title={`Bulk review for ${lgu.name}`}>
            <p className="mb-4 text-sm text-muted-foreground">
                {batch.count} eligible submissions across all pages. Submissions
                you authored or submitted require another reviewer.
            </p>
            {decision === null ? (
                <div className="flex flex-wrap gap-3">
                    <Button type="button" onClick={() => choose('approve')}>
                        Approve All
                    </Button>
                    <Button
                        type="button"
                        variant="destructive"
                        onClick={() => choose('reject')}
                    >
                        Decline All
                    </Button>
                </div>
            ) : (
                <form
                    className="space-y-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (!confirmation || queueChanged) return;
                        form.transform((data) => ({
                            ...data,
                            decision,
                            queue_token: confirmation.token,
                        }));
                        form.post(reviewLgu(lgu.id).url, {
                            preserveScroll: true,
                            onSuccess: () => choose(null),
                        });
                    }}
                >
                    <Field
                        id="bulk-review-reason"
                        label="Review notes for all eligible submissions"
                        value={form.data.reason}
                        onChange={(event) =>
                            form.setData('reason', event.target.value)
                        }
                        required
                        minLength={10}
                        maxLength={2000}
                    />
                    {decision === 'approve' && (
                        <label className="flex items-start gap-2 text-sm">
                            <input
                                type="checkbox"
                                className="mt-1"
                                required
                                checked={form.data.verification_confirmed}
                                onChange={(event) =>
                                    form.setData(
                                        'verification_confirmed',
                                        event.target.checked,
                                    )
                                }
                            />
                            I checked the source, metric, reporting coverage,
                            and quality flags for every submission.
                        </label>
                    )}
                    <ErrorList errors={form.errors} />
                    {queueChanged && (
                        <p role="alert" className="text-sm text-destructive">
                            The queue changed. Cancel and review the updated
                            submissions before confirming again.
                        </p>
                    )}
                    <div className="flex flex-wrap gap-3">
                        <Button
                            type="submit"
                            variant={
                                decision === 'reject'
                                    ? 'destructive'
                                    : 'default'
                            }
                            disabled={form.processing || queueChanged}
                        >
                            Confirm {label} ({batch.count})
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={form.processing}
                            onClick={() => choose(null)}
                        >
                            Cancel
                        </Button>
                    </div>
                </form>
            )}
        </Panel>
    );
}
