import { Form, Link } from '@inertiajs/react';
import { Panel, RegistryPage, SelectField } from '@/components/registry-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { index, readiness } from '@/routes/admin/tourist-arrivals';
import { aggregate } from '@/routes/arrival-reports';

type LguHistory = {
    id: number;
    name: string;
    province: string;
    latestMonth: string | null;
    verifiedMonths: number;
    missingMonths: string[];
    overlappingMonths: string[];
    methodChanged: boolean;
    definitionChanged: boolean;
};

function ReadinessStatus({ lgu }: { lgu: LguHistory }) {
    const issues = [
        lgu.methodChanged && 'Collection method or coverage changed',
        lgu.definitionChanged && 'Metric definition changed',
        lgu.overlappingMonths.length > 0 &&
            `Multiple verified records for ${lgu.overlappingMonths.join(', ')}`,
    ].filter(Boolean);

    if (issues.length > 0) {
        return (
            <>
                <Badge variant="secondary">Needs review</Badge>
                <ul className="mt-1 space-y-1 text-muted-foreground">
                    {issues.map((issue) => (
                        <li key={String(issue)}>{issue}</li>
                    ))}
                </ul>
            </>
        );
    }

    return lgu.missingMonths.length ? (
        <Badge variant="outline">Insufficient history</Badge>
    ) : (
        <Badge>Ready for pilot backtesting</Badge>
    );
}

export default function ArrivalReadiness({
    metric,
    metrics,
    startMonth,
    endMonth,
    lgus,
}: {
    metric: string;
    metrics: { code: string; name: string }[];
    startMonth: string;
    endMonth: string;
    lgus: LguHistory[];
}) {
    return (
        <RegistryPage
            title="Arrival Data Readiness"
            description="Check the latest 36 completed months of verified LGU-wide reports for all visitor origins before starting a forecast."
        >
            <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline">
                    <Link href={index()}>Tourist Arrivals</Link>
                </Button>
                <Button asChild variant="outline">
                    <Link href={aggregate()}>Approved LGU Reports</Link>
                </Button>
            </div>
            <Panel title={`Reporting window · ${startMonth} to ${endMonth}`}>
                {metrics.length > 0 && (
                    <Form
                        action={readiness()}
                        key={metric}
                        className="mb-4 flex flex-wrap items-start gap-3"
                    >
                        {({ errors, processing }) => (
                            <>
                                <SelectField
                                    id="readiness-metric"
                                    label="Reported Metric"
                                    name="metric"
                                    defaultValue={metric}
                                    error={errors.metric}
                                >
                                    {metrics.map(({ code, name }) => (
                                        <option key={code} value={code}>
                                            {name}
                                        </option>
                                    ))}
                                </SelectField>
                                <Button className="mt-6" disabled={processing}>
                                    Apply Metric
                                </Button>
                            </>
                        )}
                    </Form>
                )}
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead>
                            <tr>
                                <th scope="col" className="p-2">
                                    LGU
                                </th>
                                <th scope="col" className="p-2">
                                    Latest Verified Month
                                </th>
                                <th scope="col" className="p-2">
                                    Verified Months
                                </th>
                                <th scope="col" className="p-2">
                                    Missing Months
                                </th>
                                <th scope="col" className="p-2">
                                    Status
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {lgus.map((lgu) => (
                                <tr key={lgu.id} className="border-t align-top">
                                    <th
                                        scope="row"
                                        className="p-2 text-left font-medium"
                                    >
                                        {lgu.name}
                                        <span className="block font-normal text-muted-foreground">
                                            {lgu.province}
                                        </span>
                                    </th>
                                    <td className="p-2">
                                        {lgu.latestMonth ??
                                            'No verified reports'}
                                    </td>
                                    <td className="p-2 tabular-nums">
                                        {lgu.verifiedMonths} / 36
                                    </td>
                                    <td className="p-2">
                                        {lgu.missingMonths.length ? (
                                            <details>
                                                <summary className="cursor-pointer underline">
                                                    {lgu.missingMonths.length}{' '}
                                                    missing
                                                </summary>
                                                <p className="mt-1 max-w-56 text-muted-foreground">
                                                    {lgu.missingMonths.join(
                                                        ', ',
                                                    )}
                                                </p>
                                            </details>
                                        ) : (
                                            'None'
                                        )}
                                    </td>
                                    <td className="p-2">
                                        <ReadinessStatus lgu={lgu} />
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {lgus.length === 0 && (
                    <p className="mt-3 text-sm text-muted-foreground">
                        No LGUs are configured for the Negros Island Region.
                    </p>
                )}
            </Panel>
        </RegistryPage>
    );
}
