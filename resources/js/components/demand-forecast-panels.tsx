import { Form } from '@inertiajs/react';
import { Panel, SelectField } from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import { store, template } from '@/routes/admin/tourist-arrivals/weather';

export type ForecastRange = {
    lower: number;
    upper: number;
    sampleCount: number;
    level: number;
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
                <p className="text-sm text-muted-foreground">
                    No scheduled forecast runs are registered for this LGU and
                    metric.
                </p>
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
                        </details>
                    ))}
                </div>
            )}
        </Panel>
    );
}
