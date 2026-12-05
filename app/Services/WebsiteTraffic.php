<?php

namespace App\Services;

use App\Models\SiteVisit;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;

/** Weekly website visitor counts and recent activity for the NIR Tourism dashboard. */
class WebsiteTraffic
{
    public const TIMEZONE = 'Asia/Manila';

    /** @return array<string, mixed> */
    public function week(?string $requestedWeek): array
    {
        $currentWeek = CarbonImmutable::now(self::TIMEZONE)->startOfWeek(CarbonImmutable::MONDAY);
        $start = $currentWeek;
        if (is_string($requestedWeek) && preg_match('/\A\d{4}-\d{2}-\d{2}\z/', $requestedWeek)) {
            $requested = rescue(fn () => CarbonImmutable::createFromFormat('!Y-m-d', $requestedWeek, self::TIMEZONE), report: false);
            if ($requested && $requested->format('Y-m-d') === $requestedWeek) {
                $start = $requested->startOfWeek(CarbonImmutable::MONDAY);
            }
        }
        if ($start->greaterThan($currentWeek)) {
            $start = $currentWeek;
        }
        $end = $start->addWeek();
        $visits = fn () => SiteVisit::query()->where('created_at', '>=', $start->utc())->where('created_at', '<', $end->utc());

        $daily = $visits()->selectRaw("to_char(created_at at time zone 'Asia/Manila', 'YYYY-MM-DD') as day")
            ->selectRaw('count(distinct visitor_key) as visitors')
            ->selectRaw("count(*) filter (where method = 'GET') as page_views")
            ->groupBy('day')->get()->keyBy('day');
        $totals = $visits()->selectRaw('count(distinct visitor_key) as visitors')
            ->selectRaw("count(*) filter (where method = 'GET') as page_views")
            ->selectRaw("count(*) filter (where method <> 'GET') as actions")
            ->selectRaw('count(distinct user_id) as signed_in_users')->toBase()->first();

        return [
            'week' => $start->toDateString(),
            'label' => $start->format('M j').' – '.$end->subDay()->format('M j, Y'),
            'previousWeek' => $start->subWeek()->toDateString(),
            'nextWeek' => $start->lessThan($currentWeek) ? $start->addWeek()->toDateString() : null,
            'days' => collect(range(0, 6))->map(function (int $offset) use ($start, $daily) {
                $day = $start->addDays($offset);
                $row = $daily->get($day->toDateString());

                return [
                    'date' => $day->toDateString(),
                    'day' => $day->format('D'),
                    'visitors' => (int) ($row->visitors ?? 0),
                    'pageViews' => (int) ($row->page_views ?? 0),
                ];
            })->all(),
            'totals' => [
                'visitors' => (int) ($totals->visitors ?? 0),
                'pageViews' => (int) ($totals->page_views ?? 0),
                'actions' => (int) ($totals->actions ?? 0),
                'signedInUsers' => (int) ($totals->signed_in_users ?? 0),
            ],
            'activity' => $this->activity($visits()),
        ];
    }

    /**
     * @param  Builder<SiteVisit>  $visits
     * @return LengthAwarePaginator<int, array{
     *     id: int,
     *     time: string|null,
     *     visitor: string|null,
     *     guestId: string,
     *     activity: string,
     *     path: string,
     *     device: string,
     *     ipAddress: string|null,
     * }>
     */
    private function activity($visits): LengthAwarePaginator
    {
        return $visits->with('user:id,name')->latest('id')
            ->paginate(15, ['id', 'visitor_key', 'user_id', 'method', 'path', 'activity', 'device', 'ip_address', 'created_at'], 'activity_page')
            ->withQueryString()
            ->through(fn (SiteVisit $visit) => [
                'id' => $visit->id,
                'time' => $visit->created_at?->toISOString(),
                'visitor' => $visit->user?->name,
                'guestId' => strtoupper(substr($visit->visitor_key, 0, 6)),
                'activity' => $visit->activity,
                'path' => $visit->path,
                'device' => $visit->device,
                'ipAddress' => $visit->ip_address,
            ]);
    }
}
