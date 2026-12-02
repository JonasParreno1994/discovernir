import { Link, useForm } from '@inertiajs/react';
import { useState } from 'react';
import {
    Field,
    Panel,
    RegistryPage,
    SelectField,
} from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import { index as catalog } from '@/routes/catalog';
import { destroy, update } from '@/routes/catalog/capacity';

type Assessment = {
    month: string;
    forecast: number | null;
    visitLimit: number | null;
    sourceReference: string | null;
    status: 'unassessed' | 'at_or_above' | 'approaching' | 'below';
};

const number = new Intl.NumberFormat('en-PH');
const monthName = new Intl.DateTimeFormat('en-PH', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
});
const monthLabel = (month: string) =>
    monthName.format(new Date(`${month}-01T00:00:00Z`));

const advisories = {
    at_or_above: {
        label: 'At or above capacity',
        className: 'text-destructive',
    },
    approaching: {
        label: 'Approaching capacity',
        className: 'text-amber-800 dark:text-amber-300',
    },
    below: { label: 'Below warning level', className: 'text-muted-foreground' },
    unassessed: {
        label: 'Assessment unavailable',
        className: 'text-muted-foreground',
    },
};

function LimitForm({ month, visitLimit, sourceReference }: Assessment) {
    const form = useForm({
        visit_limit: visitLimit?.toString() ?? '',
        source_reference: sourceReference ?? '',
        scope_confirmed: false,
    });

    return (
        <form
            className="mt-4 max-w-xl space-y-4"
            onSubmit={(event) => {
                event.preventDefault();
                form.put(update(month).url, {
                    preserveScroll: true,
                    onSuccess: () => form.setData('scope_confirmed', false),
                });
            }}
        >
            <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
                <Field
                    id="visit-limit"
                    label="Monthly visit limit"
                    type="number"
                    min={1}
                    max={2147483647}
                    required
                    value={form.data.visit_limit}
                    error={form.errors.visit_limit}
                    onChange={(event) =>
                        form.setData('visit_limit', event.target.value)
                    }
                />
                <Field
                    id="source-reference"
                    label="Capacity document reference"
                    placeholder="Document title, date or reference number"
                    required
                    maxLength={255}
                    value={form.data.source_reference}
                    error={form.errors.source_reference}
                    onChange={(event) =>
                        form.setData('source_reference', event.target.value)
                    }
                />
            </div>
            <label className="flex items-start gap-2 text-sm">
                <input
                    type="checkbox"
                    className="mt-0.5 size-4 shrink-0 accent-primary"
                    required
                    checked={form.data.scope_confirmed}
                    aria-invalid={!!form.errors.scope_confirmed}
                    aria-describedby={
                        form.errors.scope_confirmed
                            ? 'scope-confirmed-error'
                            : undefined
                    }
                    onChange={(event) =>
                        form.setData('scope_confirmed', event.target.checked)
                    }
                />
                I checked that the document applies to the whole LGU and gives a
                limit in visits for {monthLabel(month)}.
            </label>
            {form.errors.scope_confirmed && (
                <p
                    id="scope-confirmed-error"
                    className="text-sm text-destructive"
                >
                    {form.errors.scope_confirmed}
                </p>
            )}
            <div className="flex flex-wrap gap-2">
                <Button disabled={form.processing}>Save visit limit</Button>
                {visitLimit !== null && (
                    <Button
                        type="button"
                        variant="outline"
                        disabled={form.processing}
                        onClick={() => {
                            if (
                                window.confirm(
                                    `Clear the visit limit for ${monthLabel(month)}?`,
                                )
                            ) {
                                form.delete(destroy(month).url, {
                                    preserveScroll: true,
                                });
                            }
                        }}
                    >
                        Clear visit limit
                    </Button>
                )}
            </div>
        </form>
    );
}

export default function CapacityPlanning({
    lgu,
    months,
    warningPercent,
}: {
    lgu: string;
    months: Assessment[];
    warningPercent: number;
}) {
    const [selectedMonth, setSelectedMonth] = useState(months[0].month);
    const selected =
        months.find(({ month }) => month === selectedMonth) ?? months[0];

    return (
        <RegistryPage
            title="Capacity Planning"
            description={`Compare ${lgu}’s LGU-wide visit forecasts with documented monthly limits.`}
        >
            <div>
                <Button variant="outline" asChild>
                    <Link href={catalog('attraction')}>
                        Back to Tourism Spots
                    </Link>
                </Button>
            </div>
            <Panel title="Monthly capacity advisories">
                <p className="mb-2 max-w-3xl text-sm text-muted-foreground">
                    A month is flagged when forecast visits reach{' '}
                    {warningPercent}% of its documented limit. At 100% or more,
                    the forecast is at or above capacity. Review flagged months
                    when planning staffing and visitor flow.
                </p>
                <p className="mb-4 max-w-3xl text-sm text-muted-foreground">
                    The forecast uses the verified LGU-wide visit count from the
                    same month last year. It provides a point estimate with no
                    uncertainty range.
                </p>
                <div className="overflow-x-auto rounded-lg border">
                    <table className="w-full min-w-[34rem] text-left text-sm">
                        <thead>
                            <tr>
                                <th scope="col" className="px-4 py-3">
                                    Month
                                </th>
                                <th scope="col" className="px-4 py-3">
                                    Forecast visits
                                </th>
                                <th scope="col" className="px-4 py-3">
                                    Visit limit
                                </th>
                                <th scope="col" className="px-4 py-3">
                                    Advisory
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {months.map(
                                ({
                                    month,
                                    forecast,
                                    visitLimit,
                                    sourceReference,
                                    status,
                                }) => (
                                    <tr
                                        key={month}
                                        className="border-t align-top"
                                    >
                                        <th
                                            scope="row"
                                            className="px-4 py-3 font-medium"
                                        >
                                            {monthLabel(month)}
                                        </th>
                                        <td className="px-4 py-3 tabular-nums">
                                            {forecast === null
                                                ? 'Unavailable'
                                                : number.format(forecast)}
                                        </td>
                                        <td className="px-4 py-3 tabular-nums">
                                            {visitLimit === null
                                                ? 'Undocumented'
                                                : number.format(visitLimit)}
                                            {sourceReference && (
                                                <p className="mt-1 max-w-64 text-xs wrap-anywhere text-muted-foreground">
                                                    {sourceReference}
                                                </p>
                                            )}
                                        </td>
                                        <td
                                            className={`px-4 py-3 font-medium ${advisories[status].className}`}
                                        >
                                            {advisories[status].label}
                                        </td>
                                    </tr>
                                ),
                            )}
                        </tbody>
                    </table>
                </div>
            </Panel>
            <Panel title="Document a monthly visit limit">
                <div className="max-w-xs">
                    <SelectField
                        id="limit-month"
                        label="Month"
                        value={selected.month}
                        onChange={(event) =>
                            setSelectedMonth(event.target.value)
                        }
                    >
                        {months.map(({ month }) => (
                            <option key={month} value={month}>
                                {monthLabel(month)}
                            </option>
                        ))}
                    </SelectField>
                </div>
                <LimitForm key={JSON.stringify(selected)} {...selected} />
            </Panel>
        </RegistryPage>
    );
}
