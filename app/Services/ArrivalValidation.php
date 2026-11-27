<?php

namespace App\Services;

use App\Enums\ArrivalGrain;
use App\Enums\ObservationStatus;
use App\Enums\OrganizationType;
use App\Enums\ReportingUnit;
use App\Enums\VisitorOrigin;
use App\Models\ArrivalObservation;
use App\Models\CatalogListing;
use App\Models\DataSource;
use App\Models\MetricDefinition;
use App\Models\Organization;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ArrivalValidation
{
    /**
     * @return array<string,mixed> */
    public function rules(): array
    {
        return ['metric_code' => ['required', 'string', 'max:60'], 'metric_version' => ['required', 'integer', 'min:1'],
            'source_id' => ['required', 'integer'], 'reporting_unit' => ['required', Rule::enum(ReportingUnit::class)],
            'listing_id' => ['nullable', 'integer', 'min:1'], 'visitor_origin' => ['required', Rule::enum(VisitorOrigin::class)],
            'period_start' => ['required', 'date_format:Y-m-d'], 'period_end' => ['required', 'date_format:Y-m-d', 'after_or_equal:period_start', 'before:'.now('Asia/Manila')->toDateString()],
            'grain' => ['required', Rule::enum(ArrivalGrain::class)], 'value' => ['required', 'integer', 'min:0', 'max:1000000000000']];
    }

    /**
     * @param array<string,mixed> $input
     * @param list<int> $ignore
     * @return array<string,mixed> */
    public function validate(array $input, Organization $organization, array $ignore = []): array
    {
        $data = Validator::make($input, $this->rules())->validate();
        $metric = MetricDefinition::query()->where('code', $data['metric_code'])->where('version', $data['metric_version'])->first();
        $source = DataSource::query()->where('organization_id', $organization->id)->whereKey($data['source_id'])->first();
        $errors = [];
        if (! $metric) {
            $errors['metric_code'] = 'Select a supported metric and version.';
        } elseif (! in_array($data['reporting_unit'], $metric->reporting_units, true)) {
            $errors['reporting_unit'] = 'This metric does not support that reporting unit.';
        }
        if (! $source) {
            $errors['source_id'] = 'Select a source registered by your organization.';
        } elseif ($source->collected_at->lt($data['period_end'])) {
            $errors['source_id'] = 'The collection date must cover the end of this reporting period.';
        } elseif ($metric?->aggregation_rule === 'non_additive' && mb_strlen(trim($source->deduplication_method ?? '')) < 10) {
            $errors['source_id'] = 'Distinct-person metrics require a documented deduplication method.';
        }
        $start = CarbonImmutable::createFromFormat('!Y-m-d', $data['period_start']);
        $end = CarbonImmutable::createFromFormat('!Y-m-d', $data['period_end']);
        if (! $start || ! $end) {
            throw ValidationException::withMessages(['period_start' => 'Use valid calendar dates.']);
        }
        $aligned = match ($data['grain']) {
            'daily' => $start->equalTo($end),
            'monthly' => $start->day === 1 && $end->toDateString() === $start->endOfMonth()->toDateString(),
            'annual' => $start->format('m-d') === '01-01' && $end->toDateString() === $start->endOfYear()->toDateString(),
            default => false,
        };
        if (! $aligned) {
            $errors['period_end'] = 'Use one complete day, calendar month, or calendar year for the selected grain.';
        }
        $listingId = $data['listing_id'] ?? null;
        if ($data['reporting_unit'] === 'lgu') {
            if ($listingId !== null || $organization->type !== OrganizationType::Lgu) {
                $errors['reporting_unit'] = 'Only an LGU office may report an LGU-wide count, without a listing.';
            }
        } else {
            $listing = CatalogListing::query()->where('lgu_id', $organization->lgu_id)->where('kind', $data['reporting_unit'])
                ->whereNotNull('published_revision_id')->whereHas('organization', fn ($q) => $q->available())->whereKey($listingId)->first();
            if (! $listing || ($organization->type === OrganizationType::Enterprise && $listing->organization_id !== $organization->id)) {
                $errors['listing_id'] = 'Select an approved listing in your authorized scope.';
            }
        }
        if (! $metric || ! $source || $errors !== []) {
            throw ValidationException::withMessages($errors);
        }
        $data['listing_id'] = $listingId === null ? null : (int) $listingId;
        if ($this->conflicts($data, (int) $organization->lgu_id, $ignore)->exists()) {
            throw ValidationException::withMessages(['period_start' => 'A duplicate, overlapping period, or contradictory source exists. Reconcile it through a correction or withdrawal.']);
        }
        $flags = [];
        if ((int) $data['value'] === 0) {
            $flags[] = 'zero_count';
        }
        if ($source->authority_status !== 'official_document') {
            $flags[] = $source->authority_status === 'estimated' ? 'estimated_source' : 'unconfirmed_source_authority';
        }
        $prior = ArrivalObservation::query()->where('lgu_id', $organization->lgu_id)->where('metric_definition_id', $metric->id)
            ->where('reporting_unit', $data['reporting_unit'])->where('listing_id', $data['listing_id'])->where('visitor_origin', $data['visitor_origin'])
            ->where('grain', $data['grain'])->where('status', ObservationStatus::Verified)->where('period_end', '<', $data['period_start'])
            ->whereHas('source', fn ($q) => $q->where('protocol_hash', $source->protocol_hash))->orderByDesc('period_end')->limit(6)->pluck('value');
        if ($prior->count() >= 3 && $data['value'] > max(100, (float) $prior->median() * 10)) {
            $flags[] = 'high_outlier_review';
        }
        unset($data['metric_code'], $data['metric_version']);

        return [...$data, 'metric_definition_id' => $metric->id, 'quality_flags' => $flags];
    }

    /**
     * @param array<string,mixed> $data
     * @param list<int> $ignore
     * @return Builder<ArrivalObservation> */
    public function conflicts(array $data, int $lguId, array $ignore = []): Builder
    {
        return ArrivalObservation::query()->where('lgu_id', $lguId)->where('reporting_unit', $data['reporting_unit'])
            ->where('listing_id', $data['listing_id'] ?? null)->whereHas('metric', fn ($q) => $q->where('code', $data['metric_code']))
            ->whereIn('status', [ObservationStatus::Draft, ObservationStatus::Submitted, ObservationStatus::Verified])
            ->whereNotIn('id', $ignore)->where('period_start', '<=', $data['period_end'])->where('period_end', '>=', $data['period_start'])
            ->where(function ($query) use ($data) {
                if ($data['visitor_origin'] !== 'all') {
                    $query->whereIn('visitor_origin', [$data['visitor_origin'], 'all']);
                }
            });
    }
}
