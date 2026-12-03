import { Form, Link } from '@inertiajs/react';
import {
    ForecastRunRegistry,
    WeatherArchiveImport,
    WeatherForecastComparison,
} from '@/components/demand-forecast-panels';
import type {
    ForecastRun,
    WeatherResults,
} from '@/components/demand-forecast-panels';
import {
    EmptyState,
    Panel,
    RegistryPage,
    SelectField,
} from '@/components/registry-ui';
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
    status: 'ready' | 'insufficient_history' | 'needs_review';
};

type PilotBacktest = {
    lgu: string;
    metric: string;
    unit: string;
    testData: boolean;
    mae: number | null;
    retrospectiveMae: number;
    availableAtCutoffCount: number;
    months: {
        month: string;
        actual: number;
        predicted: number;
        error: number;
        availableAtCutoff: boolean;
    }[];
    nextMonth: string;
    nextPrediction: number;
    weather: WeatherResults;
    comparison: {
        months: {
            month: string;
            actual: number;
            seasonal: number;
            arrivalsOnly: number;
            withAccommodation: number;
        }[];
        seasonalMae: number | null;
        arrivalsOnlyMae: number | null;
        withAccommodationMae: number | null;
    };
};

function ReadinessStatus({ lgu }: { lgu: LguHistory }) {
    const issues = [
        lgu.methodChanged && 'Collection method or coverage changed',
        lgu.definitionChanged && 'Metric definition changed',
        lgu.overlappingMonths.length > 0 &&
            `Multiple verified records for ${lgu.overlappingMonths.join(', ')}`,
    ].filter(Boolean);

    if (lgu.status === 'needs_review') {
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

    return lgu.status === 'insufficient_history' ? (
        <Badge variant="outline">Insufficient history</Badge>
    ) : (
        <Badge>Ready for pilot backtesting</Badge>
    );
}

function AccommodationComparison({ pilot }: { pilot: PilotBacktest }) {
    const { comparison } = pilot;
    const format = new Intl.NumberFormat('en-PH', { maximumFractionDigits: 2 });
    const unit = pilot.unit.replaceAll('_', ' ');

    return (
        <Panel title="Accommodation Forecast Comparison">
            <p className="mb-3 text-sm text-muted-foreground">
                Both candidate forecasts use the same three-nearest-neighbors
                method. The accommodation version adds occupancy from two months
                earlier, room count, and guest capacity for the same reporting
                establishments.
            </p>
            {comparison.months.length === 0 ? (
                <p className="text-sm">
                    No months qualified for comparison. Each forecast needs
                    verified arrival and accommodation inputs available at the
                    cutoff and at least six comparable training months.
                </p>
            ) : (
                <>
                    <p className="mb-3 text-sm">
                        Mean absolute error over {comparison.months.length}{' '}
                        shared months, in {unit} per month.
                    </p>
                    <dl className="mb-4 flex flex-wrap gap-x-8 gap-y-3 text-sm">
                        {[
                            ['Seasonal baseline', comparison.seasonalMae],
                            ['Arrivals only', comparison.arrivalsOnlyMae],
                            [
                                'With accommodation',
                                comparison.withAccommodationMae,
                            ],
                        ].map(([label, error]) => (
                            <div key={label}>
                                <dt className="text-muted-foreground">
                                    {label}
                                </dt>
                                <dd className="font-medium">
                                    {typeof error === 'number'
                                        ? format.format(error)
                                        : 'Unavailable'}
                                </dd>
                            </div>
                        ))}
                    </dl>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm tabular-nums">
                            <thead>
                                <tr>
                                    {[
                                        'Month',
                                        'Actual',
                                        'Seasonal Baseline',
                                        'Arrivals Only',
                                        'With Accommodation',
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
                            <tbody>
                                {comparison.months.map((row) => (
                                    <tr key={row.month} className="border-t">
                                        <th
                                            scope="row"
                                            className="p-2 font-medium"
                                        >
                                            {row.month}
                                        </th>
                                        {[
                                            row.actual,
                                            row.seasonal,
                                            row.arrivalsOnly,
                                            row.withAccommodation,
                                        ].map((value, index) => (
                                            <td key={index} className="p-2">
                                                {format.format(value)}
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </>
            )}
        </Panel>
    );
}

function PilotResults({ pilot }: { pilot: PilotBacktest }) {
    const number = new Intl.NumberFormat('en-PH', {
        maximumFractionDigits: 2,
    });
    const unit = pilot.unit.replaceAll('_', ' ');

    return (
        <Panel title={`Pilot backtest · ${pilot.lgu}`}>
            <p className="text-sm text-muted-foreground">
                {pilot.metric} · Seasonal-naïve baseline using the same month
                from the previous year.
            </p>
            <dl className="my-4 flex flex-wrap gap-x-8 gap-y-3 text-sm">
                <div>
                    <dt className="text-muted-foreground">
                        Mean absolute error using inputs verified at cutoff
                    </dt>
                    <dd className="font-medium">
                        {pilot.mae === null
                            ? 'Unavailable'
                            : `${number.format(pilot.mae)} ${unit} per month`}
                    </dd>
                </div>
                {pilot.availableAtCutoffCount < pilot.months.length && (
                    <div>
                        <dt className="text-muted-foreground">
                            Retrospective mean absolute error
                        </dt>
                        <dd className="font-medium">
                            {number.format(pilot.retrospectiveMae)} {unit} per
                            month
                        </dd>
                    </div>
                )}
                <div>
                    <dt className="text-muted-foreground">
                        Forecast for {pilot.nextMonth}
                    </dt>
                    <dd className="font-medium">
                        {number.format(pilot.nextPrediction)} {unit}
                    </dd>
                </div>
            </dl>
            <p className="mb-3 text-sm text-muted-foreground">
                Uses currently verified reports. For{' '}
                {pilot.availableAtCutoffCount} of {pilot.months.length} months,
                the input report was already verified at the forecast date.
                Synthetic inputs produce test results only.
            </p>
            <div className="overflow-x-auto">
                <table className="w-full text-left text-sm tabular-nums">
                    <caption className="sr-only">
                        Monthly pilot backtest results
                    </caption>
                    <thead>
                        <tr>
                            <th scope="col" className="p-2">
                                Month
                            </th>
                            <th scope="col" className="p-2">
                                Actual
                            </th>
                            <th scope="col" className="p-2">
                                Forecast
                            </th>
                            <th scope="col" className="p-2">
                                Absolute Error
                            </th>
                            <th scope="col" className="p-2">
                                Input Verified at Cutoff
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {pilot.months.map((month) => (
                            <tr key={month.month} className="border-t">
                                <th scope="row" className="p-2 font-medium">
                                    {month.month}
                                </th>
                                <td className="p-2">
                                    {number.format(month.actual)}
                                </td>
                                <td className="p-2">
                                    {number.format(month.predicted)}
                                </td>
                                <td className="p-2">
                                    {number.format(month.error)}
                                </td>
                                <td className="p-2">
                                    {month.availableAtCutoff ? 'Yes' : 'No'}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </Panel>
    );
}

export default function ArrivalReadiness({
    metric,
    metrics,
    startMonth,
    endMonth,
    requiredMonths,
    lgus,
    pilot,
    pilotUnavailable,
    forecastRuns,
    selectedLgu,
    officeLgus,
    canImportWeather,
}: {
    metric: string;
    metrics: { code: string; name: string }[];
    startMonth: string;
    endMonth: string;
    requiredMonths: number;
    lgus: LguHistory[];
    pilot: PilotBacktest | null;
    pilotUnavailable: boolean;
    forecastRuns: ForecastRun[];
    selectedLgu: number | null;
    officeLgus: number[];
    canImportWeather: boolean;
}) {
    const selected = lgus.find(({ id }) => id === selectedLgu);
    const scopedLgus = lgus.filter(({ id }) => officeLgus.includes(id));

    return (
        <RegistryPage
            title="Arrival Data Readiness"
            description={`Check the latest ${requiredMonths} completed months of verified LGU-wide reports for all visitor origins before starting a forecast.`}
        >
            <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline">
                    <Link href={index()}>Tourist Arrivals</Link>
                </Button>
                <Button asChild variant="outline">
                    <Link href={aggregate()}>Approved LGU Reports</Link>
                </Button>
            </div>
            {pilot?.testData && (
                <p className="text-sm font-medium">
                    This backtest includes test data. Results are for
                    demonstration only.
                </p>
            )}
            {pilot && <PilotResults pilot={pilot} />}
            {pilot && <AccommodationComparison pilot={pilot} />}
            {pilot && (
                <WeatherForecastComparison
                    results={pilot.weather}
                    unit={pilot.unit}
                />
            )}
            {selected && (
                <ForecastRunRegistry runs={forecastRuns} lgu={selected.name} />
            )}
            {pilotUnavailable && (
                <p role="alert" className="text-sm text-destructive">
                    This LGU and metric need complete, consistent verified
                    reports before running a pilot backtest.
                </p>
            )}
            {canImportWeather && scopedLgus.length > 0 && (
                <WeatherArchiveImport lgus={scopedLgus} />
            )}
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
                                <th scope="col" className="p-2">
                                    Action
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
                                        {lgu.verifiedMonths} / {requiredMonths}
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
                                    <td className="p-2">
                                        {officeLgus.includes(lgu.id) && (
                                            <Button
                                                asChild
                                                size="sm"
                                                variant="outline"
                                            >
                                                <Link
                                                    href={readiness({
                                                        query: {
                                                            metric,
                                                            pilot_lgu: lgu.id,
                                                        },
                                                    })}
                                                    aria-label={`${lgu.status === 'ready' ? 'Run Pilot Backtest' : 'View Forecast Runs'} for ${lgu.name}`}
                                                >
                                                    {lgu.status === 'ready'
                                                        ? 'Run Pilot Backtest'
                                                        : 'View Forecast Runs'}
                                                </Link>
                                            </Button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {lgus.length === 0 && (
                    <EmptyState className="mt-3">
                        No LGUs are configured for the Negros Island Region.
                    </EmptyState>
                )}
            </Panel>
        </RegistryPage>
    );
}
