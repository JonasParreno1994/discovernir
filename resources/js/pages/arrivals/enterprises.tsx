import { Form, Link } from '@inertiajs/react';
import { useState } from 'react';
import {
    Field,
    Panel,
    RegistryPage,
    SelectField,
} from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import { index as arrivalImports } from '@/routes/arrival-imports';
import { index } from '@/routes/lgu-enterprise-arrivals';

const columns = [
    { key: 'arrivals', label: 'Guest arrivals' },
    { key: 'checkIns', label: 'Party check-ins' },
    { key: 'overnightGuests', label: 'Overnight guests' },
    { key: 'dayTourGuests', label: 'Day-tour guests' },
] as const;

type Counts = Record<(typeof columns)[number]['key'], number>;
type Enterprise = Counts & { id: number; name: string };

function EnterpriseChart({ enterprises }: { enterprises: Enterprise[] }) {
    const [metric, setMetric] = useState<keyof Counts>('arrivals');
    const ranked = enterprises
        .filter((enterprise) => enterprise[metric] > 0)
        .sort((a, b) => b[metric] - a[metric]);
    const peak = ranked[0]?.[metric] ?? 1;

    return (
        <Panel title="Compare Enterprises">
            <div className="mb-4 max-w-xs">
                <SelectField
                    id="enterprise-chart-metric"
                    label="Chart metric"
                    value={metric}
                    onChange={(event) =>
                        setMetric(event.target.value as keyof Counts)
                    }
                >
                    {columns.map(({ key, label }) => (
                        <option key={key} value={key}>
                            {label}
                        </option>
                    ))}
                </SelectField>
            </div>
            {ranked.length > 8 && (
                <p className="mb-3 text-sm text-muted-foreground">
                    Showing the top 8 enterprises. The table below includes
                    every enterprise.
                </p>
            )}
            {ranked.length ? (
                <ol className="grid gap-3">
                    {ranked.slice(0, 8).map((enterprise) => (
                        <li key={enterprise.id}>
                            <div className="mb-1 flex justify-between gap-3 text-sm">
                                <span className="font-medium wrap-anywhere">
                                    {enterprise.name}
                                </span>
                                <span className="shrink-0 font-semibold tabular-nums">
                                    {enterprise[metric].toLocaleString()}
                                </span>
                            </div>
                            <div
                                aria-hidden="true"
                                className="h-2.5 overflow-hidden rounded-full bg-muted"
                            >
                                <div
                                    className="h-full rounded-full bg-primary"
                                    style={{
                                        width: `${(enterprise[metric] / peak) * 100}%`,
                                    }}
                                />
                            </div>
                        </li>
                    ))}
                </ol>
            ) : (
                <p className="text-sm text-muted-foreground">
                    No counts for this metric in the selected date range.
                </p>
            )}
        </Panel>
    );
}

function CountCells({ counts }: { counts: Counts }) {
    return columns.map(({ key }) => (
        <td key={key} className="p-2 text-right tabular-nums">
            {counts[key].toLocaleString()}
        </td>
    ));
}

export default function EnterpriseArrivals({
    lgu,
    filters,
    enterprises,
    totals,
}: {
    lgu: string;
    filters: { start: string; end: string };
    enterprises: Enterprise[];
    totals: Counts;
}) {
    return (
        <RegistryPage
            title="Enterprise Tourist Arrivals"
            description={`Recorded enterprise visits in ${lgu}. Dates are based on Philippine time.`}
        >
            <div className="flex flex-wrap items-end justify-between gap-4">
                <Form
                    action={index()}
                    key={`${filters.start}-${filters.end}`}
                    className="flex flex-wrap items-start gap-3"
                >
                    {({ errors, processing }) => (
                        <>
                            <Field
                                id="arrival-start"
                                name="start"
                                label="Start Date"
                                type="date"
                                defaultValue={filters.start}
                                error={errors.start}
                                required
                            />
                            <Field
                                id="arrival-end"
                                name="end"
                                label="End Date"
                                type="date"
                                defaultValue={filters.end}
                                error={errors.end}
                                required
                            />
                            <Button className="mt-6" disabled={processing}>
                                Apply Dates
                            </Button>
                        </>
                    )}
                </Form>
                <Button variant="outline" asChild>
                    <Link href={arrivalImports()}>Arrival Imports</Link>
                </Button>
            </div>
            {enterprises.length > 0 && (
                <EnterpriseChart enterprises={enterprises} />
            )}
            <Panel title="Arrivals by Enterprise">
                {enterprises.length ? (
                    <>
                        <div className="overflow-x-auto">
                            <table
                                className="w-full text-left text-sm"
                                aria-describedby="enterprise-count-notes"
                            >
                                <thead>
                                    <tr>
                                        <th scope="col" className="p-2">
                                            Enterprise
                                        </th>
                                        {columns.map(({ key, label }) => (
                                            <th
                                                key={key}
                                                scope="col"
                                                className="p-2 text-right"
                                            >
                                                {label}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {enterprises.map((enterprise) => (
                                        <tr
                                            key={enterprise.id}
                                            className="border-t"
                                        >
                                            <th
                                                scope="row"
                                                className="p-2 font-medium"
                                            >
                                                {enterprise.name}
                                            </th>
                                            <CountCells counts={enterprise} />
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot className="border-t bg-muted/40 font-semibold">
                                    <tr>
                                        <th scope="row" className="p-2">
                                            LGU Total
                                        </th>
                                        <CountCells counts={totals} />
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                        <p
                            id="enterprise-count-notes"
                            className="mt-4 text-sm text-muted-foreground"
                        >
                            Each party check-in counts once. Guest arrivals
                            include companions, and repeat visits count again.
                            {totals.arrivals >
                                totals.overnightGuests + totals.dayTourGuests &&
                                ' Arrivals also include records without a visit type.'}
                        </p>
                    </>
                ) : (
                    <p className="text-sm text-muted-foreground">
                        There are no enterprise accounts registered in this LGU.
                    </p>
                )}
            </Panel>
        </RegistryPage>
    );
}
