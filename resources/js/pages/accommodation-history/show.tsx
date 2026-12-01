import { Link, useForm } from '@inertiajs/react';
import {
    ErrorList,
    Field,
    Pager,
    Panel,
    RegistryPage,
    SelectField,
} from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import * as routes from '@/routes/accommodation-history';
import type { Paginated } from '@/types/tenancy';
import { kindLabels, type Batch } from './index';

type Record = {
    id: number;
    period_start: string;
    period_end: string;
    occupied_room_nights: number | null;
    available_room_nights: number | null;
    room_type: string | null;
    room_count: number | null;
    max_guests_per_room: number | null;
    report_available_on: string;
    historical_verified_on: string | null;
    source_reference: string;
};

export default function AccommodationHistoryBatch({
    batch,
    records,
    canReview,
}: {
    batch: Batch;
    records: Paginated<Record>;
    canReview: boolean;
}) {
    const form = useForm({ decision: '', reason: '' });
    const occupancy = batch.kind === 'occupancy';
    const headings = [
        occupancy ? 'Reporting Month' : 'Effective Dates',
        ...(occupancy
            ? ['Occupied Room-Nights', 'Available Room-Nights', 'Occupancy']
            : ['Room Type', 'Rooms', 'Max Guests per Room']),
        'Report Available',
        'Historical Verification',
        'Source Reference',
    ];

    return (
        <RegistryPage
            title={`${kindLabels[batch.kind]} · Batch #${batch.id}`}
            description={`${batch.establishment.name} · ${batch.organization.name}`}
        >
            <div>
                <Button asChild variant="outline">
                    <Link href={routes.index()}>
                        History Accommodation Data
                    </Link>
                </Button>
            </div>
            <Panel title="Submission Status">
                <p className="font-medium capitalize">{batch.status}</p>
                {batch.reviewed_at && (
                    <p className="mt-2 text-sm">
                        Reviewed{' '}
                        {new Intl.DateTimeFormat('en-PH', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                            timeZone: 'Asia/Manila',
                        }).format(new Date(batch.reviewed_at))}{' '}
                        Philippine time
                    </p>
                )}
                {batch.review_reason && (
                    <p className="mt-2 text-sm whitespace-pre-wrap">
                        {batch.review_reason}
                    </p>
                )}
                {canReview && (
                    <form
                        className="mt-4 max-w-xl space-y-3"
                        onSubmit={(event) => {
                            event.preventDefault();
                            form.post(routes.review(batch.id).url);
                        }}
                    >
                        <SelectField
                            id="decision"
                            label="Review Decision"
                            required
                            value={form.data.decision}
                            onChange={(event) =>
                                form.setData('decision', event.target.value)
                            }
                        >
                            <option value="">Select decision</option>
                            <option value="verified">Verify batch</option>
                            <option value="rejected">Reject batch</option>
                        </SelectField>
                        <Field
                            id="reason"
                            label="Review Notes"
                            minLength={10}
                            maxLength={2000}
                            required
                            value={form.data.reason}
                            onChange={(event) =>
                                form.setData('reason', event.target.value)
                            }
                        />
                        <ErrorList errors={form.errors} />
                        <Button disabled={form.processing}>
                            Record Decision
                        </Button>
                    </form>
                )}
            </Panel>
            <Panel title="Submitted Records">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead>
                            <tr>
                                {headings.map((heading) => (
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
                            {records.data.map((record) => (
                                <tr key={record.id} className="border-t">
                                    <th scope="row" className="p-2 font-medium">
                                        {occupancy
                                            ? record.period_start.slice(0, 7)
                                            : `${record.period_start} – ${record.period_end}`}
                                    </th>
                                    {occupancy ? (
                                        <>
                                            <td className="p-2">
                                                {record.occupied_room_nights}
                                            </td>
                                            <td className="p-2">
                                                {record.available_room_nights}
                                            </td>
                                            <td className="p-2">
                                                {record.available_room_nights
                                                    ? `${(((record.occupied_room_nights ?? 0) / record.available_room_nights) * 100).toFixed(1)}%`
                                                    : '—'}
                                            </td>
                                        </>
                                    ) : (
                                        <>
                                            <td className="p-2">
                                                {record.room_type}
                                            </td>
                                            <td className="p-2">
                                                {record.room_count}
                                            </td>
                                            <td className="p-2">
                                                {record.max_guests_per_room}
                                            </td>
                                        </>
                                    )}
                                    <td className="p-2">
                                        {record.report_available_on}
                                    </td>
                                    <td className="p-2">
                                        {record.historical_verified_on ?? '—'}
                                    </td>
                                    <td className="p-2 wrap-anywhere">
                                        {record.source_reference}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {records.last_page > 1 && <Pager data={records} />}
            </Panel>
        </RegistryPage>
    );
}
