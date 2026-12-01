import { formatUiLabel } from '@/lib/utils';
import { useForm } from '@inertiajs/react';
import {
    RegistryPage,
    Panel,
    Field,
    SelectField,
    ErrorList,
    Pager,
} from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import { store } from '@/routes/arrival-sources';
import { ArrivalNav } from './partials';
import type { Source, Metric } from '@/types/arrivals';
import type { Paginated } from '@/types/tenancy';
export default function ArrivalSources({
    sources,
    metrics,
    sourceTypes,
    authorities,
}: {
    sources: Paginated<Source>;
    metrics: Metric[];
    sourceTypes: string[];
    authorities: string[];
}) {
    const form = useForm({
        agency: '',
        source_type: sourceTypes[0],
        document_ref: '',
        collected_at: '',
        authority_status: 'reported',
        methodology: '',
        coverage: '',
        deduplication_method: '',
    });
    return (
        <RegistryPage
            title="Sources And Metric Dictionary"
            description="Definitions are versioned. Source authority is a documented claim checked during review; registering a source does not approve its counts."
        >
            <ArrivalNav />
            <Panel title="Metric Definitions">
                <div className="space-y-4">
                    {metrics.map((m) => (
                        <article key={m.id}>
                            <h3 className="font-semibold">
                                {m.name} V{m.version} · {m.unit}
                            </h3>
                            <p className="text-sm">{m.definition}</p>
                            <p className="text-sm text-muted-foreground">
                                Reporting units: {m.reporting_units.join(', ')}{' '}
                                · {m.aggregation_rule}
                            </p>
                        </article>
                    ))}
                </div>
            </Panel>
            <Panel title="Register An Immutable Source">
                <form
                    className="grid gap-4 sm:grid-cols-2"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post(store().url, {
                            onSuccess: () => form.reset(),
                        });
                    }}
                >
                    <Field
                        id="agency"
                        label="Source Agency / Establishment"
                        required
                        value={form.data.agency}
                        onChange={(e) => form.setData('agency', e.target.value)}
                    />
                    <Field
                        id="document-ref"
                        label="Document / Register Reference (No Personal Data)"
                        required
                        value={form.data.document_ref}
                        onChange={(e) =>
                            form.setData('document_ref', e.target.value)
                        }
                    />
                    <SelectField
                        id="source-type"
                        label="Source Type"
                        value={form.data.source_type}
                        onChange={(e) =>
                            form.setData('source_type', e.target.value)
                        }
                    >
                        {sourceTypes.map((t) => (
                            <option key={t} value={t}>
                                {formatUiLabel(t)}
                            </option>
                        ))}
                    </SelectField>
                    <SelectField
                        id="authority"
                        label="Documented Source Authority"
                        value={form.data.authority_status}
                        onChange={(e) =>
                            form.setData('authority_status', e.target.value)
                        }
                    >
                        {authorities.map((a) => (
                            <option key={a} value={a}>
                                {formatUiLabel(a)}
                            </option>
                        ))}
                    </SelectField>
                    <Field
                        id="collected"
                        label="Collection / Extraction Date"
                        type="date"
                        required
                        value={form.data.collected_at}
                        onChange={(e) =>
                            form.setData('collected_at', e.target.value)
                        }
                    />
                    {(
                        [
                            'methodology',
                            'coverage',
                            'deduplication_method',
                        ] as const
                    ).map((key) => (
                        <div key={key} className="sm:col-span-2">
                            <label
                                className="mb-2 block text-sm font-medium"
                                htmlFor={key}
                            >
                                {key === 'methodology'
                                    ? 'Counting Method'
                                    : key === 'coverage'
                                      ? 'Reporting Coverage / Sampling Frame'
                                      : 'Deduplication Method (Required For Distinct People)'}
                            </label>
                            <textarea
                                id={key}
                                className="min-h-20 w-full rounded-md border bg-background p-3"
                                value={form.data[key]}
                                maxLength={2000}
                                required={key !== 'deduplication_method'}
                                onChange={(e) =>
                                    form.setData(key, e.target.value)
                                }
                            />
                        </div>
                    ))}
                    <div className="sm:col-span-2">
                        <ErrorList errors={form.errors} />
                        <Button className="mt-3" disabled={form.processing}>
                            Register Source
                        </Button>
                    </div>
                </form>
            </Panel>
            <Panel title="Source Register">
                <ul className="divide-y">
                    {sources.data.map((s) => (
                        <li key={s.id} className="space-y-1 py-3 text-sm">
                            <h3 className="font-semibold">
                                #{s.id} {s.agency} — {s.document_ref}
                            </h3>
                            <p>
                                {formatUiLabel(s.source_type)} ·{' '}
                                {formatUiLabel(s.authority_status)} · collected{' '}
                                {s.collected_at.slice(0, 10)}
                            </p>
                            <p>{s.methodology}</p>
                            <p>Coverage: {s.coverage}</p>
                            <p>
                                Deduplication:{' '}
                                {s.deduplication_method ?? 'Not Documented'}
                            </p>
                        </li>
                    ))}
                </ul>
                {sources.data.length === 0 && <p>No sources registered yet.</p>}
                <Pager data={sources} />
            </Panel>
        </RegistryPage>
    );
}
