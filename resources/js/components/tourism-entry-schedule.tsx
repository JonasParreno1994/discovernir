import type { TourismEntry } from '@/types/lgu-tourism';

const dateLabel = new Intl.DateTimeFormat('en-PH', {
    dateStyle: 'medium',
    timeZone: 'UTC',
});

export function TourismEntrySchedule({ entry }: { entry: TourismEntry }) {
    if (!entry.start_date) return null;

    const start = dateLabel.format(new Date(entry.start_date));
    const end =
        entry.end_date && entry.end_date !== entry.start_date
            ? dateLabel.format(new Date(entry.end_date))
            : null;

    return (
        <p className="text-sm font-medium">
            {start}
            {entry.start_time && `, ${entry.start_time}`}
            {end && ` – ${end}`}
            {entry.end_time &&
                (end ? `, ${entry.end_time}` : ` · Ends ${entry.end_time}`)}
        </p>
    );
}
