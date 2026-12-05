import { Form } from '@inertiajs/react';
import { EmptyState, Panel, SelectField } from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import { store, template } from '@/routes/admin/tourist-arrivals/weather';

export type ForecastRange = {
    lower: number;
    upper: number;
    sampleCount: number;
    level: number;
};

type PredictionEvidence = {
    prediction: number;
    baseline: number;
    adjustment: number;
    inputs: number[];
    ranges: number[];
    neighbors: {
        month: string | null;
        inputs: number[];
        residual: number;
        distance: number;
    }[];
};

export type ForecastRun = {
    id: number;
    month: string;
    cutoff: string;
    modelVersion: string;
    datasetVersion: string;
    status: string;
    unit: string | null;
    seasonal: number | null;
    arrivalsOnly: number | null;
    withWeather: number | null;
    weatherSource: string | null;
    uncertainty: ForecastRange | null;
    sourceMonth: string;
    explanations: {
        arrivalsOnly: PredictionEvidence | null;
        withWeather: PredictionEvidence | null;
    } | null;
    weatherLimitation: string | null;
};

type ModelScores = { mae: number; rmse: number; wape: number | null };

export type WeatherResults = {
    evaluatedMonths: number;
    weatherCoveredMonths: number;
    eligibleMonths: number;
    seasonal: ModelScores | null;
    arrivalsOnly: ModelScores | null;
    withWeather: ModelScores | null;
    months: {
        month: string;
        source: string;
        actual: number;
        seasonal: number;
        arrivalsOnly: number;
        withWeather: number;
    }[];
};

const number = new Intl.NumberFormat('en-PH', { maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat('en-PH', {
    style: 'percent',
    maximumFractionDigits: 1,
});

export function WeatherArchiveImport({
    lgus,
}: {
    lgus: { id: number; name: string }[];
}) {
    return (
        <Panel title="Monthly Weather Archive">
            <p className="mb-3 text-sm text-muted-foreground">
                Upload full Philippine calendar months of rainfall and mean
                temperature. Keep the original issue, availability and revision
                timestamps from your source. Use ISO 8601 with a time zone.
            </p>
            <Button asChild variant="outline" size="sm">
                <a href={template.url()}>Download CSV template</a>
            </Button>
            <Form
                action={store()}
                resetOnSuccess
                className="mt-4 grid max-w-2xl gap-3"
            >
                {({ errors, processing }) => (
                    <>
                        <SelectField
                            id="weather-lgu"
                            name="lgu_id"
                            label="LGU"
                            error={errors.lgu_id}
                            defaultValue=""
                        >
                            <option value="" disabled>
                                Select an LGU
                            </option>
                            {lgus.map(({ id, name }) => (
                                <option key={id} value={id}>
                                    {name}
                                </option>
                            ))}
                        </SelectField>
                        <label className="grid gap-1 text-sm font-medium">
                            Weather CSV
                            <input
                                className="rounded-md border p-2"
                                type="file"
                                name="weather_file"
                                accept=".csv,text/csv"
                                required
                            />
                        </label>
                        {errors.weather_file && (
                            <p
                                role="alert"
                                className="text-sm text-destructive"
                            >
                                {errors.weather_file}
                            </p>
                        )}
                        <label className="flex items-start gap-2 text-sm">
                            <input
                                className="mt-1"
                                type="checkbox"
                                name="archive_confirmed"
                                value="1"
                                required
                            />
                            I verified these measurements and timestamps against
                            the named archive and confirmed they cover this LGU.
                        </label>
                        {errors.archive_confirmed && (
                            <p
                                role="alert"
                                className="text-sm text-destructive"
                            >
                                {errors.archive_confirmed}
                            </p>
                        )}
                        <Button className="w-fit" disabled={processing}>
                            Import weather
                        </Button>
                    </>
                )}
            </Form>
        </Panel>
    );
}

export function WeatherForecastComparison({
    results,
    unit,
}: {
    results: WeatherResults;
    unit: string;
}) {
    return (
        <Panel title="Weather Forecast Comparison">
            <p className="mb-3 text-sm">
                {results.weatherCoveredMonths} of {results.evaluatedMonths}{' '}
                backtest months had both lagged observations and a full-month
                archived forecast available by the cutoff.{' '}
                {results.eligibleMonths} qualified for comparison.
            </p>
            {results.eligibleMonths === 0 ? (
                <p className="text-sm text-muted-foreground">
                    Scoring also requires verified arrivals and at least six
                    comparable training months from the same weather source.
                </p>
            ) : (
                <>
                    <p className="mb-2 text-sm text-muted-foreground">
                        All models use the same scored months. MAE and RMSE are
                        in {unit.replaceAll('_', ' ')} per month.
                    </p>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead>
                                <tr>
                                    {['Model', 'MAE', 'RMSE', 'WAPE'].map(
                                        (column) => (
                                            <th
                                                scope="col"
                                                key={column}
                                                className="p-2"
                                            >
                                                {column}
                                            </th>
                                        ),
                                    )}
                                </tr>
                            </thead>
                            <tbody>
                                {(
                                    [
                                        ['Seasonal baseline', results.seasonal],
                                        ['Arrivals only', results.arrivalsOnly],
                                        [
                                            'Arrivals with weather',
                                            results.withWeather,
                                        ],
                                    ] as const
                                ).map(([label, scores]) => (
                                    <tr key={label} className="border-t">
                                        <th
                                            scope="row"
                                            className="p-2 font-medium"
                                        >
                                            {label}
                                        </th>
                                        <td className="p-2">
                                            {scores
                                                ? number.format(scores.mae)
                                                : '—'}
                                        </td>
                                        <td className="p-2">
                                            {scores
                                                ? number.format(scores.rmse)
                                                : '—'}
                                        </td>
                                        <td className="p-2">
                                            {scores?.wape == null
                                                ? '—'
                                                : percent.format(scores.wape)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <details className="mt-3 text-sm">
                        <summary className="cursor-pointer">
                            Scored months and weather sources
                        </summary>
                        <ul className="mt-2 space-y-1">
                            {results.months.map(({ month, source }) => (
                                <li key={month}>
                                    {month} · {source}
                                </li>
                            ))}
                        </ul>
                    </details>
                </>
            )}
        </Panel>
    );
}

const forecastInputs = [
    'Same month last year (visits)',
    'Observed rainfall two months earlier (mm)',
    'Observed mean temperature two months earlier (°C)',
    'Forecast rainfall (mm)',
    'Forecast mean temperature (°C)',
];

function PredictionExplanation({
    title,
    evidence,
}: {
    title: string;
    evidence: PredictionEvidence;
}) {
    return (
        <section className="mt-3 space-y-2 border-t pt-3">
            <h4 className="font-semibold">{title}</h4>
            <p>
                The model adds the average historical error (
                {number.format(evidence.adjustment)}) to the seasonal baseline (
                {number.format(evidence.baseline)}), rounds to whole visits and
                floors the result at zero. Forecast:{' '}
                {number.format(evidence.prediction)} visits.
            </p>
            <p className="text-muted-foreground">
                The three months below had the smallest squared differences
                after scaling each input by its training range. Inputs with no
                variation are ignored.
            </p>
            <div className="overflow-x-auto">
                <table className="w-full text-left">
                    <thead>
                        <tr>
                            <th scope="col" className="p-2">
                                Input
                            </th>
                            <th scope="col" className="p-2">
                                Forecast month
                            </th>
                            {evidence.neighbors.map(({ month }) => (
                                <th key={month} scope="col" className="p-2">
                                    {month}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {evidence.inputs.map((value, index) => (
                            <tr
                                key={forecastInputs[index]}
                                className="border-t"
                            >
                                <th scope="row" className="p-2 font-medium">
                                    {forecastInputs[index]}
                                    <span className="block font-normal text-muted-foreground">
                                        Training range{' '}
                                        {number.format(evidence.ranges[index])}
                                    </span>
                                </th>
                                <td className="p-2">{number.format(value)}</td>
                                {evidence.neighbors.map(({ month, inputs }) => (
                                    <td key={month} className="p-2">
                                        {number.format(inputs[index])}
                                    </td>
                                ))}
                            </tr>
                        ))}
                        <tr className="border-t">
                            <th scope="row" className="p-2 font-medium">
                                Squared distance
                            </th>
                            <td className="p-2">—</td>
                            {evidence.neighbors.map(({ month, distance }) => (
                                <td key={month} className="p-2">
                                    {number.format(distance)}
                                </td>
                            ))}
                        </tr>
                        <tr className="border-t">
                            <th scope="row" className="p-2 font-medium">
                                Historical error (actual minus baseline)
                            </th>
                            <td className="p-2">—</td>
                            {evidence.neighbors.map(({ month, residual }) => (
                                <td key={month} className="p-2">
                                    {number.format(residual)}
                                </td>
                            ))}
                        </tr>
                    </tbody>
                </table>
            </div>
            <p className="text-muted-foreground">
                A prediction range is available only for eligible seasonal
                forecasts.
            </p>
        </section>
    );
}

export function ForecastRunRegistry({
    runs,
    lgu,
}: {
    runs: ForecastRun[];
    lgu: string;
}) {
    return (
        <Panel title={`Scheduled Forecast Runs · ${lgu}`}>
            {runs.length === 0 ? (
                <EmptyState>
                    No scheduled forecast runs are registered for this LGU and
                    metric.
                </EmptyState>
            ) : (
                <div className="space-y-2">
                    {runs.map((run) => (
                        <details
                            key={run.id}
                            className="rounded-md border p-3 text-sm"
                        >
                            <summary className="cursor-pointer font-medium">
                                {run.month} · {run.status.replaceAll('_', ' ')}
                            </summary>
                            <dl className="mt-3 grid gap-1 break-all">
                                {[
                                    ['Cutoff', run.cutoff],
                                    ['Model version', run.modelVersion],
                                    ['Dataset version', run.datasetVersion],
                                    ['Seasonal forecast', run.seasonal],
                                    [
                                        'Arrivals-only candidate',
                                        run.arrivalsOnly,
                                    ],
                                    ['Weather candidate', run.withWeather],
                                    ['Weather source', run.weatherSource],
                                    ['Unit', run.unit?.replaceAll('_', ' ')],
                                    [
                                        'Seasonal prediction range',
                                        run.uncertainty
                                            ? `${number.format(run.uncertainty.lower)}–${number.format(run.uncertainty.upper)} · ${run.uncertainty.level}% target coverage · ${run.uncertainty.sampleCount} historical errors`
                                            : null,
                                    ],
                                ].map(([label, value]) => (
                                    <div key={label}>
                                        <dt className="inline text-muted-foreground">
                                            {label}{' '}
                                        </dt>
                                        <dd className="inline font-medium">
                                            {typeof value === 'number'
                                                ? number.format(value)
                                                : (value ?? 'Unavailable')}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                            <details className="mt-3 rounded-md border p-3">
                                <summary className="cursor-pointer font-semibold">
                                    Why this forecast?
                                </summary>
                                {run.seasonal !== null && (
                                    <p className="mt-2">
                                        The seasonal forecast reuses{' '}
                                        {number.format(run.seasonal)} verified
                                        visits from {run.sourceMonth}.
                                    </p>
                                )}
                                {run.explanations?.arrivalsOnly && (
                                    <PredictionExplanation
                                        title="Arrivals-only candidate"
                                        evidence={run.explanations.arrivalsOnly}
                                    />
                                )}
                                {run.explanations?.withWeather && (
                                    <PredictionExplanation
                                        title="Weather candidate"
                                        evidence={run.explanations.withWeather}
                                    />
                                )}
                                {run.weatherLimitation && (
                                    <p className="mt-2 text-muted-foreground">
                                        {run.weatherLimitation}
                                    </p>
                                )}
                                {run.explanations &&
                                    run.seasonal !== null &&
                                    run.arrivalsOnly === null && (
                                        <p className="mt-2 text-muted-foreground">
                                            Fewer than six verified training
                                            months were available for the
                                            arrivals-only candidate.
                                        </p>
                                    )}
                                {!run.explanations &&
                                    (run.arrivalsOnly !== null ||
                                        run.withWeather !== null) && (
                                        <p className="mt-2 text-muted-foreground">
                                            This run was recorded before
                                            advanced forecast explanations were
                                            stored.
                                        </p>
                                    )}
                                {run.seasonal === null && (
                                    <p className="mt-2 text-muted-foreground">
                                        This run did not produce a forecast. See
                                        the run status above.
                                    </p>
                                )}
                            </details>
                        </details>
                    ))}
                </div>
            )}
        </Panel>
    );
}
