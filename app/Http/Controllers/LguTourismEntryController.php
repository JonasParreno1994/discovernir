<?php

namespace App\Http\Controllers;

use App\Enums\LguTourismEntryKind;
use App\Http\Requests\SaveLguTourismEntryRequest;
use App\Http\Resources\LguTourismEntryResource;
use App\Models\LguTourismEntry;
use App\Policies\LguTourismEntryPolicy;
use App\Services\OrganizationContext;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class LguTourismEntryController extends Controller
{
    public function __construct(private OrganizationContext $context) {}

    public function index(Request $request, LguTourismEntryPolicy $policy): Response
    {
        $membership = $this->context->membership();
        $products = $request->query('view') === 'products';
        $month = $this->month($request);
        $entries = LguTourismEntry::query()->where('organization_id', $membership->organization_id);

        if ($products) {
            $entries->where('kind', LguTourismEntryKind::Product)->orderBy('title');
        } else {
            $entries->where('kind', '!=', LguTourismEntryKind::Product)
                ->where('start_date', '<=', $month->endOfMonth()->toDateString())
                ->whereRaw('coalesce(end_date, start_date) >= ?', [$month->toDateString()])
                ->orderBy('start_date')->orderBy('start_time');
        }

        return Inertia::render('lgu-tourism/index', [
            'view' => $products ? 'products' : 'calendar',
            'month' => $month->format('Y-m'),
            'previousMonth' => $month->year === 1000 && $month->month === 1 ? null : $month->subMonth()->format('Y-m'),
            'nextMonth' => $month->year === 9999 && $month->month === 12 ? null : $month->addMonth()->format('Y-m'),
            'entries' => $entries->orderBy('id')->paginate(20)->withQueryString()->through(fn (LguTourismEntry $entry) => [
                ...$this->entryData($entry, $request),
                'canEdit' => $policy->canEdit($membership, $entry),
            ]),
        ]);
    }

    public function create(Request $request): Response
    {
        $products = $request->query('view') === 'products';

        return Inertia::render('lgu-tourism/form', [
            'entry' => null,
            'kind' => $products ? LguTourismEntryKind::Product : LguTourismEntryKind::Activity,
            'kinds' => $this->kinds($products),
            'returnQuery' => $products ? ['view' => 'products'] : ['month' => $this->month($request)->format('Y-m')],
            'canDelete' => false,
            'canPublish' => Gate::allows('publish', LguTourismEntry::class),
        ]);
    }

    public function store(SaveLguTourismEntryRequest $request): RedirectResponse
    {
        $membership = $this->context->membership();
        $entry = new LguTourismEntry($request->entryData());
        $entry->forceFill(['organization_id' => $membership->organization_id, 'created_by' => $membership->user_id]);
        $entry->save();

        return to_route('lgu-tourism.index', $this->entryQuery($entry))->with('success', 'Entry added.');
    }

    public function edit(Request $request, LguTourismEntry $entry): Response
    {
        $products = $entry->kind === LguTourismEntryKind::Product;

        return Inertia::render('lgu-tourism/form', [
            'entry' => $this->entryData($entry, $request),
            'kind' => $entry->kind,
            'kinds' => $this->kinds($products),
            'returnQuery' => $request->query('month') && ! $products
                ? ['month' => $this->month($request)->format('Y-m')]
                : $this->entryQuery($entry),
            'canDelete' => Gate::allows('delete', $entry),
            'canPublish' => Gate::allows('publish', LguTourismEntry::class),
        ]);
    }

    public function update(SaveLguTourismEntryRequest $request, LguTourismEntry $entry): RedirectResponse
    {
        $entry = DB::transaction(function () use ($request, $entry) {
            $current = LguTourismEntry::query()->lockForUpdate()->findOrFail($entry->id);
            Gate::authorize('update', $current);
            $current->update($request->entryData());

            return $current;
        });

        return to_route('lgu-tourism.index', $this->entryQuery($entry))->with('success', 'Entry saved.');
    }

    public function destroy(LguTourismEntry $entry): RedirectResponse
    {
        $entry->delete();

        return to_route('lgu-tourism.index', $this->entryQuery($entry))->with('success', 'Entry removed.');
    }

    private function month(Request $request): CarbonImmutable
    {
        $month = $request->query('month');

        return is_string($month) && preg_match('/\A[1-9][0-9]{3}-(0[1-9]|1[0-2])\z/', $month)
            ? CarbonImmutable::createFromFormat('!Y-m', $month, 'Asia/Manila')
            : CarbonImmutable::now('Asia/Manila')->startOfMonth();
    }

    /** @return array<int, array{value: string, label: string}> */
    private function kinds(bool $products): array
    {
        return collect(LguTourismEntryKind::cases())
            ->filter(fn (LguTourismEntryKind $kind) => ($kind === LguTourismEntryKind::Product) === $products)
            ->map(fn (LguTourismEntryKind $kind) => ['value' => $kind->value, 'label' => $kind->label()])->values()->all();
    }

    /** @return array<string, string> */
    private function entryQuery(LguTourismEntry $entry): array
    {
        return $entry->kind === LguTourismEntryKind::Product
            ? ['view' => 'products']
            : ['month' => $entry->start_date->format('Y-m')];
    }

    /** @return array<string, mixed> */
    private function entryData(LguTourismEntry $entry, Request $request): array
    {
        return [...(new LguTourismEntryResource($entry))->resolve($request), 'is_public' => $entry->is_public];
    }
}
