import { Link, router } from '@inertiajs/react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { Field, Pager, Panel, RegistryPage } from '@/components/registry-ui';
import { TourismEntrySchedule } from '@/components/tourism-entry-schedule';
import { Button } from '@/components/ui/button';
import { create, edit, index } from '@/routes/lgu-tourism';
import type { Paginated } from '@/types/tenancy';
import type { OfficeTourismEntry } from '@/types/lgu-tourism';

const monthLabel = new Intl.DateTimeFormat('en-PH', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
});

export default function LguTourismIndex({
    view,
    month,
    previousMonth,
    nextMonth,
    entries,
}: {
    view: 'calendar' | 'products';
    month: string;
    previousMonth: string | null;
    nextMonth: string | null;
    entries: Paginated<OfficeTourismEntry & { canEdit: boolean }>;
}) {
    const products = view === 'products';
    const calendar = (value: string) => index({ query: { month: value } });
    const title = products
        ? 'Local Products'
        : monthLabel.format(new Date(`${month}-01`));

    return (
        <RegistryPage title="Activities & Local Products">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <nav
                    aria-label="Tourism workspace"
                    className="flex flex-wrap gap-2"
                >
                    <Button variant={products ? 'ghost' : 'secondary'} asChild>
                        <Link
                            href={calendar(month)}
                            aria-current={products ? undefined : 'page'}
                        >
                            Calendar of Activities
                        </Link>
                    </Button>
                    <Button variant={products ? 'secondary' : 'ghost'} asChild>
                        <Link
                            href={index({ query: { view: 'products', month } })}
                            aria-current={products ? 'page' : undefined}
                        >
                            Local Products
                        </Link>
                    </Button>
                </nav>
                <Button asChild>
                    <Link
                        href={create({
                            query: products ? { view: 'products' } : { month },
                        })}
                    >
                        <Plus aria-hidden="true" />
                        {products ? 'Add Product' : 'Add Calendar Entry'}
                    </Link>
                </Button>
            </div>

            {!products && (
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <form
                        className="flex items-end gap-2"
                        onSubmit={(event) => {
                            event.preventDefault();
                            const selected = new FormData(
                                event.currentTarget,
                            ).get('month');
                            if (typeof selected === 'string' && selected)
                                router.visit(calendar(selected).url);
                        }}
                    >
                        <Field
                            key={month}
                            id="calendar-month"
                            name="month"
                            label="Jump to month"
                            type="month"
                            min="1000-01"
                            max="9999-12"
                            defaultValue={month}
                            required
                        />
                        <Button type="submit" variant="outline">
                            Go
                        </Button>
                    </form>
                    <nav
                        aria-label="Calendar months"
                        className="flex flex-wrap gap-2"
                    >
                        {previousMonth && (
                            <Button variant="outline" size="icon" asChild>
                                <Link
                                    href={calendar(previousMonth)}
                                    aria-label="Previous month"
                                >
                                    <ChevronLeft />
                                </Link>
                            </Button>
                        )}
                        <Button variant="outline" asChild>
                            <Link href={index()}>This month</Link>
                        </Button>
                        {nextMonth && (
                            <Button variant="outline" size="icon" asChild>
                                <Link
                                    href={calendar(nextMonth)}
                                    aria-label="Next month"
                                >
                                    <ChevronRight />
                                </Link>
                            </Button>
                        )}
                    </nav>
                </div>
            )}

            <Panel title={title}>
                {!products &&
                    entries.data.some(
                        (entry) => entry.start_time || entry.end_time,
                    ) && (
                        <p className="text-xs text-muted-foreground">
                            Times shown in Philippine Standard Time
                        </p>
                    )}
                {entries.data.length ? (
                    <>
                        <ul className="divide-y">
                            {entries.data.map((entry) => (
                                <li
                                    key={entry.id}
                                    className="flex items-start justify-between gap-4 py-4"
                                >
                                    <div className="min-w-0 space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h3 className="font-semibold wrap-anywhere">
                                                {entry.title}
                                            </h3>
                                            {!products && (
                                                <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                                                    {entry.kindLabel}
                                                </span>
                                            )}
                                            <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                                                {entry.is_public
                                                    ? 'Public'
                                                    : 'Office only'}
                                            </span>
                                        </div>
                                        <TourismEntrySchedule entry={entry} />
                                        {entry.location && (
                                            <p className="text-sm wrap-anywhere text-muted-foreground">
                                                {entry.location}
                                            </p>
                                        )}
                                        {entry.description && (
                                            <p className="text-sm wrap-anywhere whitespace-pre-wrap text-muted-foreground">
                                                {entry.description}
                                            </p>
                                        )}
                                    </div>
                                    {entry.canEdit && (
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            asChild
                                        >
                                            <Link
                                                href={edit(entry.id, {
                                                    query: products
                                                        ? {}
                                                        : { month },
                                                })}
                                                aria-label={`Edit ${entry.title}`}
                                            >
                                                Edit
                                            </Link>
                                        </Button>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </>
                ) : (
                    <p className="text-sm text-muted-foreground">
                        {entries.total > 0
                            ? 'No entries on this page.'
                            : products
                              ? 'No local products have been added.'
                              : 'No activities scheduled for this month.'}
                    </p>
                )}
                {(entries.last_page > 1 || entries.current_page > 1) && (
                    <Pager data={entries} />
                )}
            </Panel>
        </RegistryPage>
    );
}
