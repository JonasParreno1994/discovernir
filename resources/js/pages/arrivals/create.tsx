import { useForm } from '@inertiajs/react';
import {
    RegistryPage,
    Panel,
    Field,
    SelectField,
    ErrorList,
} from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import { store } from '@/routes/arrivals';
import { ArrivalNav } from './partials';
import type { ArrivalOptions } from '@/types/arrivals';
export default function CreateObservation(props: ArrivalOptions) {
    const first = props.metrics[0];
    const form = useForm({
        metric_code: first?.code ?? '',
        metric_version: first?.version ?? 1,
        source_id: '',
        reporting_unit: props.reportingUnits[0] ?? 'lgu',
        listing_id: '',
        visitor_origin: 'all',
        period_start: '',
        period_end: '',
        grain: 'monthly',
        value: '',
    });
    const selected = props.metrics.find(
        (m) =>
            m.code === form.data.metric_code &&
            m.version === form.data.metric_version,
    );
    return (
        <RegistryPage
            title="Record an observation"
            description="Never convert check-ins, visits or tickets into unique visitors. Register the source before recording a count."
        >
            <ArrivalNav />
            <Panel title="Count and provenance">
                <form
                    className="grid gap-4 sm:grid-cols-2"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.transform((d) => ({
                            ...d,
                            listing_id:
                                d.listing_id === ''
                                    ? null
                                    : Number(d.listing_id),
                        }));
                        form.post(store().url);
                    }}
                >
                    <SelectField
                        id="metric"
                        label="Metric and version"
                        value={
                            form.data.metric_code +
                            ':' +
                            form.data.metric_version
                        }
                        onChange={(e) => {
                            const [code, version] = e.target.value.split(':');
                            form.setData((d) => ({
                                ...d,
                                metric_code: code,
                                metric_version: Number(version),
                            }));
                        }}
                    >
                        {props.metrics.map((m) => (
                            <option key={m.id} value={m.code + ':' + m.version}>
                                {m.name} v{m.version}
                            </option>
                        ))}
                    </SelectField>
                    <SelectField
                        id="source"
                        label="Registered source"
                        value={form.data.source_id}
                        onChange={(e) =>
                            form.setData('source_id', e.target.value)
                        }
                        required
                    >
                        <option value="">Select a source</option>
                        {props.sources.map((s) => (
                            <option key={s.id} value={s.id}>
                                {s.agency} — {s.document_ref}
                            </option>
                        ))}
                    </SelectField>
                    <p className="text-sm text-muted-foreground sm:col-span-2">
                        {selected?.definition}
                    </p>
                    <SelectField
                        id="reporting-unit"
                        label="Reporting entity type"
                        value={form.data.reporting_unit}
                        onChange={(e) =>
                            form.setData((d) => ({
                                ...d,
                                reporting_unit: e.target.value,
                                listing_id: '',
                            }))
                        }
                    >
                        {props.reportingUnits.map((u) => (
                            <option key={u}>{u}</option>
                        ))}
                    </SelectField>
                    <SelectField
                        id="listing"
                        label="Approved listing (empty for LGU-wide)"
                        value={form.data.listing_id}
                        disabled={form.data.reporting_unit === 'lgu'}
                        onChange={(e) =>
                            form.setData('listing_id', e.target.value)
                        }
                    >
                        <option value="">No listing</option>
                        {props.listings
                            .filter((l) => l.kind === form.data.reporting_unit)
                            .map((l) => (
                                <option key={l.id} value={l.id}>
                                    {l.name}
                                </option>
                            ))}
                    </SelectField>
                    <SelectField
                        id="origin"
                        label="Visitor origin"
                        value={form.data.visitor_origin}
                        onChange={(e) =>
                            form.setData('visitor_origin', e.target.value)
                        }
                    >
                        {props.origins.map((v) => (
                            <option key={v}>{v}</option>
                        ))}
                    </SelectField>
                    <SelectField
                        id="grain"
                        label="Period grain"
                        value={form.data.grain}
                        onChange={(e) => form.setData('grain', e.target.value)}
                    >
                        {props.grains.map((g) => (
                            <option key={g}>{g}</option>
                        ))}
                    </SelectField>
                    <Field
                        id="period-start"
                        label="Period start"
                        type="date"
                        required
                        value={form.data.period_start}
                        onChange={(e) =>
                            form.setData('period_start', e.target.value)
                        }
                    />
                    <Field
                        id="period-end"
                        label="Period end (inclusive)"
                        type="date"
                        required
                        value={form.data.period_end}
                        onChange={(e) =>
                            form.setData('period_end', e.target.value)
                        }
                    />
                    <Field
                        id="value"
                        label="Count in the selected metric unit"
                        type="number"
                        min="0"
                        max="1000000000000"
                        step="1"
                        required
                        value={form.data.value}
                        onChange={(e) => form.setData('value', e.target.value)}
                    />
                    <div className="sm:col-span-2">
                        <ErrorList errors={form.errors} />
                        <Button
                            className="mt-3"
                            disabled={form.processing || !first}
                        >
                            Save draft
                        </Button>
                    </div>
                </form>
            </Panel>
        </RegistryPage>
    );
}
