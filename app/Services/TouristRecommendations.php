<?php

namespace App\Services;

use App\Enums\CatalogKind;
use App\Models\CatalogCategory;
use App\Models\CatalogListing;
use Illuminate\Database\Eloquent\Builder;

class TouristRecommendations
{
    public const ACTIVITIES = [
        'swimming' => 'Swimming',
        'snorkeling' => 'Snorkeling',
        'diving' => 'Diving',
        'hiking' => 'Hiking',
        'camping' => 'Camping',
        'photography' => 'Photography',
        'wildlife_watching' => 'Wildlife watching',
        'heritage_tours' => 'Heritage tours',
        'food_tasting' => 'Food tasting',
        'boating' => 'Boating',
    ];

    /** @return array<string, mixed> */
    public function options(LguApplications $applications): array
    {
        return [
            ...$applications->geography(),
            'activities' => self::ACTIVITIES,
            'categories' => CatalogCategory::query()->where('kind', CatalogKind::Attraction)
                ->where('is_active', true)->orderBy('name')->get(['id', 'name']),
        ];
    }

    /**
     * @param  array<string, mixed>|null  $preferences
     * @return array<int, array<string, mixed>>
     */
    public function ranked(?array $preferences): array
    {
        $activities = $preferences['activities'] ?? [];
        $categories = $preferences['categories'] ?? [];
        if (! $activities && ! $categories) {
            return [];
        }

        $listings = $this->listings(CatalogKind::Attraction, $preferences)->lazyById();

        $matches = [];
        foreach ($listings as $listing) {
            $revision = $listing->publishedRevision;
            if (! $revision || in_array($revision->data['operating_status'] ?? null, ['temporarily_closed', 'permanently_closed'], true)) {
                continue;
            }

            $matchesActivities = array_values(array_intersect_key(self::ACTIVITIES,
                array_flip(array_intersect($activities, $revision->data['activities'] ?? []))));
            $category = in_array($revision->category_id, $categories, true) ? ($revision->data['category']['name'] ?? null) : null;
            $reasons = $matchesActivities;
            if ($category) {
                array_unshift($reasons, $category);
            }
            if ($reasons) {
                $matches[] = [
                    'id' => $listing->id,
                    'title' => $revision->title,
                    'lgu' => $listing->lgu->name,
                    'url' => route('tourism.destination', ['slug' => $listing->slug], false),
                    'reasons' => $reasons,
                    'activities' => $matchesActivities,
                    'score' => count($reasons),
                ];
            }
        }

        usort($matches, fn ($a, $b) => ($b['score'] <=> $a['score']) ?: ($a['id'] <=> $b['id']));

        return array_slice($matches, 0, 12);
    }

    /**
     * @param  array<string, mixed>|null  $preferences
     * @return array<int, array<string, mixed>>
     */
    public function enterprises(?array $preferences): array
    {
        $budget = $preferences['budget'] ?? null;
        if ($budget === null) {
            return [];
        }

        $today = now('Asia/Manila')->toDateString();
        $matches = [];
        foreach ($this->listings(CatalogKind::Enterprise, $preferences)->lazyById() as $listing) {
            $revision = $listing->publishedRevision;
            if (! $revision || in_array($revision->data['operating_status'] ?? null, ['temporarily_closed', 'permanently_closed'], true)) {
                continue;
            }

            $bestRate = null;
            foreach ($revision->data['rates'] ?? [] as $rate) {
                $amount = $rate['amount'] ?? null;
                if (($rate['currency'] ?? null) !== 'PHP' || ! is_numeric($amount) || $amount < 0 || $amount > $budget
                    || ($rate['effective_from'] ?? '') > $today || ($rate['effective_until'] ?? $today) < $today) {
                    continue;
                }
                if ($bestRate === null || $amount < $bestRate['amount']) {
                    $bestRate = ['amount' => (float) $amount, 'label' => $rate['label']];
                }
            }

            if ($bestRate !== null) {
                $matches[] = [
                    'id' => $listing->id,
                    'title' => $revision->title,
                    'lgu' => $listing->lgu->name,
                    'url' => route('tourism.business', ['slug' => $listing->slug], false),
                    'rate' => $bestRate,
                ];
            }
        }

        usort($matches, fn ($a, $b) => [$a['rate']['amount'], $a['id']] <=> [$b['rate']['amount'], $b['id']]);

        return array_slice($matches, 0, 12);
    }

    /**
     * @param  array<string, mixed>  $preferences
     * @return Builder<CatalogListing>
     */
    private function listings(CatalogKind $kind, array $preferences): Builder
    {
        return CatalogListing::query()->publicApproved()->where('kind', $kind)
            ->whereHas('lgu.province.region', fn ($region) => $region->where('psgc_code', LguApplications::REGION_CODE))
            ->when($preferences['province_id'] ?? null, fn ($query, $id) => $query->whereHas('lgu', fn ($lgu) => $lgu->where('province_id', $id)))
            ->when($preferences['lgu_id'] ?? null, fn ($query, $id) => $query->where('lgu_id', $id))
            ->with(['publishedRevision', 'lgu:id,name']);
    }
}
