import { formatUiLabel } from '@/lib/utils';
import { Link, useForm } from '@inertiajs/react';
import {
    ErrorList,
    Field,
    Pager,
    Panel,
    RegistryPage,
    SelectField,
    StatusBadge,
} from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import * as routes from '@/routes/arrival-imports';
import { ArrivalNav } from './partials';
import type { Batch, Source } from '@/types/arrivals';
import type { Paginated } from '@/types/tenancy';
export default function ArrivalImports({
    batches,
    sources,
}: {
    batches: Paginated<Batch>;
    sources: Pick<Source, 'id' | 'agency' | 'document_ref'>[];
}) {
    const form = useForm<{ source_id: string; file: File | null }>({
        source_id: '',
        file: null,
    });
    return (
        <RegistryPage
            title="Arrival Bulk Imports"
            description="Preview up to 500 rows per CSV (2 MB). Use CSV UTF-8 from Excel, without formulas or personal data."
        >
            <ArrivalNav />
            <Panel title="Validate A File">
                <a href={routes.template().url} className="underline">
                    Download The Excel-Compatible CSV Template
                </a>
                <p className="my-3 text-sm text-muted-foreground">
                    One source per file. Required headers: metric_code,
                    metric_version, reporting_unit, listing_id, visitor_origin,
                    period_start, period_end, grain, value. Leave listing_id
                    empty only for LGU-wide counts.
                </p>
                <form
                    className="space-y-4"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post(routes.preview().url, {
                            forceFormData: true,
                        });
                    }}
                >
                    <SelectField
                        id="import-source"
                        label="Evidence Source For Every Row"
                        value={form.data.source_id}
                        required
                        onChange={(e) =>
                            form.setData('source_id', e.target.value)
                        }
                    >
                        <option value="">Select Source</option>
                        {sources.map((s) => (
                            <option key={s.id} value={s.id}>
                                {s.agency} — {s.document_ref}
                            </option>
                        ))}
                    </SelectField>
                    <Field
                        id="csv-file"
                        label="CSV UTF-8 File"
                        type="file"
                        accept=".csv,text/csv"
                        required
                        onChange={(e) =>
                            form.setData('file', e.target.files?.[0] ?? null)
                        }
                    />
                    {form.progress && (
                        <p role="status">
                            Uploading {form.progress.percentage}%
                        </p>
                    )}
                    <ErrorList errors={form.errors} />
                    <Button disabled={form.processing}>
                        Validate And Preview
                    </Button>
                </form>
            </Panel>
            <Panel title="Import History">
                <ul className="divide-y">
                    {batches.data.map((b) => (
                        <li key={b.id} className="py-3 text-sm">
                            <div className="flex flex-wrap items-center gap-2">
                                <Link
                                    className="font-medium underline"
                                    href={routes.show(b.id)}
                                >
                                    Import #{b.id}
                                </Link>
                                <StatusBadge status={b.status}>
                                    {formatUiLabel(b.status)}
                                </StatusBadge>
                            </div>
                            <p>
                                {b.error_count} invalid rows ·{' '}
                                {b.created_at.slice(0, 10)}
                            </p>
                        </li>
                    ))}
                </ul>
                {batches.data.length === 0 && <p>No import previews yet.</p>}
                <Pager data={batches} />
            </Panel>
        </RegistryPage>
    );
}
