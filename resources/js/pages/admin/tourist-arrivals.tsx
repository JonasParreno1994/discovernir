import { Form, Link, usePage } from '@inertiajs/react';
import {
    EmptyState,
    Field,
    Panel,
    RegistryPage,
} from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import { index, readiness } from '@/routes/admin/tourist-arrivals';
import { aggregate } from '@/routes/arrival-reports';

type LguArrival = {
    id: number;
    name: string;
    province: string;
    checkIns: number;
    arrivals: number;
};

export default function TouristArrivals({
    filters,
    lgus,
    totalArrivals,
    totalCheckIns,
}: {
    filters: { start: string; end: string };
    lgus: LguArrival[];
    totalArrivals: number;
    totalCheckIns: number;
}) {
    const { tenancy } = usePage().props;

    return (
        <RegistryPage
            title="Tourist Arrivals by LGU"
            description="Recorded enterprise check-ins in the Negros Island Region. Each arrival count includes the guest and their companions. Guests who check in at several enterprises can be counted more than once."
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
                {tenancy.canViewArrivalAggregates && (
                    <div className="flex flex-wrap gap-2">
                        <Button asChild variant="outline">
                            <Link href={aggregate()}>Approved LGU Reports</Link>
                        </Button>
                        <Button asChild>
                            <Link href={readiness()}>Data Readiness</Link>
                        </Button>
                    </div>
                )}
            </div>
            <Panel title="Recorded Arrivals">
                {lgus.length ? (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead>
                                <tr>
                                    <th scope="col" className="p-2">
                                        LGU
                                    </th>
                                    <th scope="col" className="p-2">
                                        Province
                                    </th>
                                    <th scope="col" className="p-2 text-right">
                                        Check-ins
                                    </th>
                                    <th scope="col" className="p-2 text-right">
                                        Arrivals
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {lgus.map((lgu) => (
                                    <tr key={lgu.id} className="border-t">
                                        <th
                                            scope="row"
                                            className="p-2 font-medium"
                                        >
                                            {lgu.name}
                                        </th>
                                        <td className="p-2">{lgu.province}</td>
                                        <td className="p-2 text-right tabular-nums">
                                            {lgu.checkIns.toLocaleString()}
                                        </td>
                                        <td className="p-2 text-right tabular-nums">
                                            {lgu.arrivals.toLocaleString()}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot className="border-t bg-muted/40 font-semibold">
                                <tr>
                                    <th scope="row" colSpan={2} className="p-2">
                                        Regional Total
                                    </th>
                                    <td className="p-2 text-right tabular-nums">
                                        {totalCheckIns.toLocaleString()}
                                    </td>
                                    <td className="p-2 text-right tabular-nums">
                                        {totalArrivals.toLocaleString()}
                                    </td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                ) : (
                    <EmptyState>
                        No LGUs are configured for the Negros Island Region.
                    </EmptyState>
                )}
            </Panel>
        </RegistryPage>
    );
}
