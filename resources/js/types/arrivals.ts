export type Metric = {
    id: number;
    code: string;
    version: number;
    name: string;
    unit: string;
    aggregation_rule: string;
    definition: string;
    reporting_units: string[];
};
export type Source = {
    id: number;
    agency: string;
    document_ref: string;
    source_type: string;
    collected_at: string;
    authority_status: string;
    methodology: string;
    coverage: string;
    deduplication_method: string | null;
};
export type Observation = {
    id: number;
    value: number;
    reporting_unit: string;
    listing_id: number | null;
    visitor_origin: string;
    period_start: string;
    period_end: string;
    grain: string;
    status: string;
    revision: number;
    lock_version: number;
    replaces_id: number | null;
    correction_reason: string | null;
    review_notes: string | null;
    void_reason: string | null;
    quality_flags: string[];
    metric: Metric;
    source: Source;
    organization?: { name: string };
};
export type ArrivalOptions = {
    metrics: Metric[];
    sources: Pick<Source, 'id' | 'agency' | 'document_ref'>[];
    listings: { id: number; name: string; kind: string }[];
    reportingUnits: string[];
    grains: string[];
    origins: string[];
};
export type Batch = {
    id: number;
    source_id: number;
    status: string;
    error_count: number;
    created_at: string;
    reversal_reason?: string | null;
};
export type ImportRow = {
    line: number;
    data: Record<string, string | number | null>;
    errors: Record<string, string[]>;
    quality_flags: string[];
};
export type ReportDimensions = {
    metric: string;
    metric_code: string;
    version: number;
    unit: string;
    reporting_unit: string;
    entity: string;
    origin: string;
    grain: string;
    methodology: string;
    coverage: string;
    authority_status: string;
    aggregation_rule: string;
    total: number | null;
    caveat: string;
};
export type ReportSeries = ReportDimensions & {
    missing_periods: null | {
        count: number;
        examples: string[];
        expected: number;
        reported: number;
        percent: number | null;
    };
    points: {
        id: number;
        start: string;
        end: string;
        value: number;
        quality_flags: string[];
        source: Pick<
            Source,
            'agency' | 'document_ref' | 'collected_at' | 'authority_status'
        >;
    }[];
};
export type AggregateGroup = ReportDimensions & {
    start: string;
    end: string;
    included_lgus: number;
    lgus: { name: string; value: number; quality_flags: string[] }[];
};
