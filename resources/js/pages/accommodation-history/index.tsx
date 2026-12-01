import { Link, useForm } from '@inertiajs/react';
import { Download, Upload } from 'lucide-react';
import {
    ErrorList,
    Field,
    Pager,
    Panel,
    RegistryPage,
    SelectField,
} from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import * as routes from '@/routes/accommodation-history';
import type { Paginated } from '@/types/tenancy';

export const kindLabels = {
    occupancy: 'Monthly Occupancy',
    inventory: 'Room Inventory and Capacity',
};
export type Batch = {
    id: number;
    kind: keyof typeof kindLabels;
    status: 'submitted' | 'verified' | 'rejected';
    establishment: { name: string };
    organization: { name: string; lgu?: { id: number; name: string } | null };
    created_at: string;
    reviewed_at: string | null;
    review_reason: string | null;
};

export default function AccommodationHistory({
    canUpload,
    establishments,
    status,
    batches,
}: {
    canUpload: boolean;
    establishments: { id: number; name: string }[];
    status: string;
    batches: Paginated<Batch>;
}) {
    const form = useForm<{
        establishment_id: string;
        kind: Batch['kind'];
        file: File | null;
    }>({
        establishment_id: '',
        kind: 'occupancy',
        file: null,
    });
    const groups = new Map<number, { name: string; batches: Batch[] }>();
    for (const batch of batches.data) {
        const lgu = batch.organization.lgu;
        const key = canUpload ? 0 : (lgu?.id ?? 0);
        const group = groups.get(key) ?? {
            name: lgu?.name ?? 'LGU unavailable',
            batches: [],
        };
        group.batches.push(batch);
        groups.set(key, group);
    }

    return (
        <RegistryPage
            title="History Accommodation Data"
            description="Submit and verify historical accommodation reports by establishment."
        >
            {canUpload && (
                <Panel title="Upload Historical Records">
                    <p className="mb-3 text-sm text-muted-foreground">
                        Use one CSV per establishment and record type. Keep the
                        template columns, save as CSV UTF-8, and include up to
                        500 records.
                    </p>
                    <div className="mb-5 flex flex-wrap gap-2">
                        <Button asChild variant="outline">
                            <a href={routes.template('occupancy').url}>
                                <Download aria-hidden="true" /> Occupancy
                                Template
                            </a>
                        </Button>
                        <Button asChild variant="outline">
                            <a href={routes.template('inventory').url}>
                                <Download aria-hidden="true" /> Inventory
                                Template
                            </a>
                        </Button>
                    </div>
                    {establishments.length ? (
                        <form
                            className="space-y-4"
                            onSubmit={(event) => {
                                event.preventDefault();
                                form.post(routes.store().url, {
                                    forceFormData: true,
                                });
                            }}
                        >
                            <div className="grid gap-4 md:grid-cols-2">
                                <SelectField
                                    id="establishment"
                                    label="Establishment"
                                    required
                                    value={form.data.establishment_id}
                                    onChange={(event) =>
                                        form.setData(
                                            'establishment_id',
                                            event.target.value,
                                        )
                                    }
                                >
                                    <option value="">
                                        Select establishment
                                    </option>
                                    {establishments.map(({ id, name }) => (
                                        <option key={id} value={id}>
                                            {name}
                                        </option>
                                    ))}
                                </SelectField>
                                <SelectField
                                    id="record-kind"
                                    label="Record Type"
                                    value={form.data.kind}
                                    onChange={(event) =>
                                        form.setData(
                                            'kind',
                                            event.target.value as Batch['kind'],
                                        )
                                    }
                                >
                                    <option value="occupancy">
                                        Monthly Occupancy
                                    </option>
                                    <option value="inventory">
                                        Room Inventory and Capacity
                                    </option>
                                </SelectField>
                            </div>
                            <p className="text-sm text-muted-foreground">
                                {form.data.kind === 'occupancy'
                                    ? 'Enter one establishment-wide total per month in YYYY-MM format.'
                                    : 'Enter one row per room type and effective date range. Use inclusive start and end dates.'}{' '}
                                Use YYYY-MM-DD for dates. Include the source
                                reference and when the report became available.
                                Enter a historical verification date only when
                                the source documents it.
                            </p>
                            <Field
                                id="accommodation-file"
                                label="CSV File"
                                type="file"
                                accept=".csv,text/csv"
                                required
                                onChange={(event) =>
                                    form.setData(
                                        'file',
                                        event.target.files?.[0] ?? null,
                                    )
                                }
                            />
                            <ErrorList errors={form.errors} />
                            <Button disabled={form.processing}>
                                <Upload aria-hidden="true" /> Upload and Submit
                                for Review
                            </Button>
                        </form>
                    ) : (
                        <p className="text-sm text-muted-foreground">
                            An establishment needs a registered enterprise
                            record in this LGU before you can upload its
                            reports.
                        </p>
                    )}
                </Panel>
            )}
            <Panel
                title={
                    canUpload ? 'Upload History' : 'Accommodation Review Queue'
                }
            >
                <nav
                    aria-label="Filter batches by status"
                    className="mb-4 flex flex-wrap gap-2"
                >
                    {[
                        ['', 'All'],
                        ['submitted', 'Submitted'],
                        ['verified', 'Verified'],
                        ['rejected', 'Rejected'],
                    ].map(([value, label]) => (
                        <Button
                            key={label}
                            size="sm"
                            variant={status === value ? 'secondary' : 'outline'}
                            asChild
                        >
                            <Link
                                href={routes.index({
                                    query: { status: value || undefined },
                                })}
                                aria-current={
                                    status === value ? 'page' : undefined
                                }
                            >
                                {label}
                            </Link>
                        </Button>
                    ))}
                </nav>
                {batches.data.length ? (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead>
                                <tr>
                                    {[
                                        'Establishment',
                                        'Submitted By Office',
                                        'Record Type',
                                        'Status',
                                        'Batch',
                                    ].map((heading) => (
                                        <th
                                            key={heading}
                                            scope="col"
                                            className="p-2"
                                        >
                                            {heading}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            {Array.from(groups, ([id, group]) => (
                                <tbody key={id}>
                                    {!canUpload && (
                                        <tr>
                                            <th
                                                scope="rowgroup"
                                                colSpan={5}
                                                className="border-t bg-muted p-2 font-semibold"
                                            >
                                                {group.name}
                                            </th>
                                        </tr>
                                    )}
                                    {group.batches.map((batch) => (
                                        <tr key={batch.id} className="border-t">
                                            <th
                                                scope="row"
                                                className="p-2 font-medium"
                                            >
                                                {batch.establishment.name}
                                            </th>
                                            <td className="p-2">
                                                {batch.organization.name}
                                            </td>
                                            <td className="p-2">
                                                {kindLabels[batch.kind]}
                                            </td>
                                            <td className="p-2 capitalize">
                                                {batch.status}
                                            </td>
                                            <td className="p-2">
                                                <Link
                                                    className="text-primary underline"
                                                    href={routes.show(batch.id)}
                                                >
                                                    View #{batch.id}
                                                </Link>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            ))}
                        </table>
                    </div>
                ) : (
                    <p className="text-sm text-muted-foreground">
                        No batches for this filter.
                    </p>
                )}
                {batches.last_page > 1 && <Pager data={batches} />}
            </Panel>
        </RegistryPage>
    );
}
