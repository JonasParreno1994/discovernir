import { useForm, usePage } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Field, SelectField, ErrorList } from '@/components/registry-ui';
import { store, update } from '@/routes/catalog';
import type { Choice, ListingData, Revision } from '@/types/catalog';

export function TextArea({
    id,
    label,
    value,
    onChange,
    error,
    required = false,
}: {
    id: string;
    label: string;
    value: string;
    onChange: (value: string) => void;
    error?: string;
    required?: boolean;
}) {
    return (
        <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor={id}>
                {label}
            </label>
            <textarea
                id={id}
                className="min-h-24 w-full rounded-md border bg-background p-3 text-sm"
                value={value}
                required={required}
                aria-invalid={!!error}
                aria-describedby={error ? id + '-error' : undefined}
                onChange={(e) => onChange(e.target.value)}
            />
            {error && (
                <p id={id + '-error'} className="text-sm text-destructive">
                    {error}
                </p>
            )}
        </div>
    );
}
const days = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
];
export default function ListingForm({
    kind,
    categories,
    barangays,
    initial,
    listingId,
}: {
    kind: string;
    categories: Choice[];
    barangays: Choice[];
    initial?: Revision;
    listingId?: number;
}) {
    const { options } = usePage().props;
    const text = (key: keyof ListingData) => {
        const value = initial?.data[key];
        return typeof value === 'string' || typeof value === 'number'
            ? String(value)
            : '';
    };
    const form = useForm<
        ListingData & { revision_id?: number; lock_version?: number }
    >({
        title: initial?.title ?? '',
        category_id: initial?.data.category_id ?? '',
        description: text('description'),
        barangay_id: initial?.data.barangay_id ?? '',
        address: text('address'),
        latitude: text('latitude'),
        longitude: text('longitude'),
        location_accuracy: text('location_accuracy'),
        operating_status: text('operating_status') || 'open',
        closure_reason: text('closure_reason'),
        accessibility: text('accessibility'),
        facilities: initial?.data.facilities ?? [],
        services: initial?.data.services ?? [],
        hours: initial?.data.hours ?? [],
        rates: initial?.data.rates ?? [],
        contact_email: text('contact_email'),
        contact_phone: text('contact_phone'),
        website: text('website'),
        source_name: text('source_name'),
        source_url: text('source_url'),
        source_date: text('source_date'),
        ...(kind === 'enterprise'
            ? { registration_reference: initial?.registration_reference ?? '' }
            : {}),
        ...(initial
            ? { revision_id: initial.id, lock_version: initial.lock_version }
            : {}),
    });
    return (
        <form
            className="space-y-6"
            onSubmit={(e) => {
                e.preventDefault();
                if (listingId) {
                    form.patch(update(listingId).url);
                } else {
                    form.post(store(kind).url);
                }
            }}
        >
            {!categories.length && (
                <p role="alert" className="text-sm text-destructive">
                    An administrator must activate a category before you can
                    save a listing.
                </p>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
                <Field
                    id="listing-title"
                    label="Listing name"
                    required
                    maxLength={180}
                    value={form.data.title}
                    error={form.errors.title}
                    onChange={(e) => form.setData('title', e.target.value)}
                />
                <SelectField
                    id="listing-category"
                    label="Category"
                    required
                    value={form.data.category_id}
                    error={form.errors.category_id}
                    onChange={(e) =>
                        form.setData('category_id', e.target.value)
                    }
                >
                    <option value="">Select a category</option>
                    {categories.map((row) => (
                        <option key={row.id} value={row.id}>
                            {row.name}
                        </option>
                    ))}
                </SelectField>
            </div>
            <TextArea
                id="listing-description"
                label="Description"
                required
                value={form.data.description}
                error={form.errors.description}
                onChange={(value) => form.setData('description', value)}
            />
            <div className="grid gap-4 sm:grid-cols-2">
                <Field
                    id="listing-address"
                    label="Location / street address"
                    required
                    value={form.data.address}
                    error={form.errors.address}
                    onChange={(e) => form.setData('address', e.target.value)}
                />
                <SelectField
                    id="listing-barangay"
                    label="Barangay"
                    value={form.data.barangay_id}
                    error={form.errors.barangay_id}
                    onChange={(e) =>
                        form.setData('barangay_id', e.target.value)
                    }
                >
                    <option value="">Not specified</option>
                    {barangays.map((row) => (
                        <option key={row.id} value={row.id}>
                            {row.name}
                        </option>
                    ))}
                </SelectField>
                <Field
                    id="listing-latitude"
                    label="Latitude"
                    type="number"
                    min="-90"
                    max="90"
                    step="0.0000001"
                    value={form.data.latitude}
                    error={form.errors.latitude}
                    onChange={(e) => form.setData('latitude', e.target.value)}
                />
                <Field
                    id="listing-longitude"
                    label="Longitude"
                    type="number"
                    min="-180"
                    max="180"
                    step="0.0000001"
                    value={form.data.longitude}
                    error={form.errors.longitude}
                    onChange={(e) => form.setData('longitude', e.target.value)}
                />
                <SelectField
                    id="listing-accuracy"
                    label="Location accuracy"
                    value={form.data.location_accuracy}
                    error={form.errors.location_accuracy}
                    onChange={(e) =>
                        form.setData('location_accuracy', e.target.value)
                    }
                >
                    <option value="">Not specified</option>
                    {options.locationAccuracies.map((value) => (
                        <option key={value}>{value}</option>
                    ))}
                </SelectField>
                <SelectField
                    id="listing-operating-status"
                    label="Operating status"
                    value={form.data.operating_status}
                    error={form.errors.operating_status}
                    onChange={(e) =>
                        form.setData('operating_status', e.target.value)
                    }
                >
                    {options.operatingStatuses.map((value) => (
                        <option key={value} value={value}>
                            {value.replaceAll('_', ' ')}
                        </option>
                    ))}
                </SelectField>
            </div>
            <TextArea
                id="listing-closure"
                label="Closure reason (required for closed listings)"
                value={form.data.closure_reason}
                error={form.errors.closure_reason}
                onChange={(value) => form.setData('closure_reason', value)}
            />
            <TextArea
                id="listing-accessibility"
                label="Accessibility information"
                value={form.data.accessibility}
                error={form.errors.accessibility}
                onChange={(value) => form.setData('accessibility', value)}
            />
            {(['facilities', 'services'] as const).map((key) => (
                <fieldset key={key} className="space-y-3 rounded-lg border p-4">
                    <legend className="px-1 font-medium">
                        {key === 'facilities'
                            ? 'Facilities and amenities'
                            : 'Services offered'}
                    </legend>
                    {form.data[key].map((value, i) => (
                        <div className="flex items-end gap-2" key={i}>
                            <div className="min-w-0 flex-1">
                                <Field
                                    id={key + '-' + i}
                                    label={
                                        (key === 'facilities'
                                            ? 'Facility '
                                            : 'Service ') +
                                        (i + 1)
                                    }
                                    value={value}
                                    onChange={(e) =>
                                        form.setData(
                                            key,
                                            form.data[key].map((item, j) =>
                                                i === j ? e.target.value : item,
                                            ),
                                        )
                                    }
                                />
                            </div>
                            <Button
                                variant="outline"
                                type="button"
                                aria-label={'Remove ' + key + ' ' + (i + 1)}
                                onClick={() =>
                                    form.setData(
                                        key,
                                        form.data[key].filter(
                                            (_, j) => i !== j,
                                        ),
                                    )
                                }
                            >
                                Remove
                            </Button>
                        </div>
                    ))}
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() =>
                            form.setData(key, [...form.data[key], ''])
                        }
                    >
                        Add {key === 'facilities' ? 'facility' : 'service'}
                    </Button>
                </fieldset>
            ))}
            <fieldset className="space-y-4 rounded-lg border p-4">
                <legend className="px-1 font-medium">Operating hours</legend>
                <p className="text-sm text-muted-foreground">
                    Use local Philippine time. Omitted days have no published
                    schedule. For overnight operation, describe the schedule in
                    the description.
                </p>
                {form.data.hours.map((row, i) => (
                    <div
                        key={i}
                        className="grid items-end gap-3 sm:grid-cols-4"
                    >
                        <SelectField
                            id={'hours-day-' + i}
                            label="Day"
                            value={row.day}
                            onChange={(e) =>
                                form.setData(
                                    'hours',
                                    form.data.hours.map((item, j) =>
                                        j === i
                                            ? {
                                                  ...item,
                                                  day: Number(e.target.value),
                                              }
                                            : item,
                                    ),
                                )
                            }
                        >
                            {days.map((day, value) => (
                                <option key={day} value={value}>
                                    {day}
                                </option>
                            ))}
                        </SelectField>
                        <Field
                            id={'hours-open-' + i}
                            label="Opens"
                            type="time"
                            required
                            value={row.opens}
                            onChange={(e) =>
                                form.setData(
                                    'hours',
                                    form.data.hours.map((item, j) =>
                                        j === i
                                            ? { ...item, opens: e.target.value }
                                            : item,
                                    ),
                                )
                            }
                        />
                        <Field
                            id={'hours-close-' + i}
                            label="Closes"
                            type="time"
                            required
                            value={row.closes}
                            onChange={(e) =>
                                form.setData(
                                    'hours',
                                    form.data.hours.map((item, j) =>
                                        j === i
                                            ? {
                                                  ...item,
                                                  closes: e.target.value,
                                              }
                                            : item,
                                    ),
                                )
                            }
                        />
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() =>
                                form.setData(
                                    'hours',
                                    form.data.hours.filter((_, j) => j !== i),
                                )
                            }
                        >
                            Remove hours
                        </Button>
                    </div>
                ))}
                <Button
                    type="button"
                    variant="outline"
                    disabled={form.data.hours.length >= 7}
                    onClick={() =>
                        form.setData('hours', [
                            ...form.data.hours,
                            {
                                day: form.data.hours.length,
                                opens: '08:00',
                                closes: '17:00',
                            },
                        ])
                    }
                >
                    Add opening day
                </Button>
            </fieldset>
            <fieldset className="space-y-4 rounded-lg border p-4">
                <legend className="px-1 font-medium">
                    Published fees (PHP)
                </legend>
                <p className="text-sm text-muted-foreground">
                    Record the source and effective dates. An empty list means
                    fees are not provided.
                </p>
                {form.data.rates.map((row, i) => (
                    <div
                        key={i}
                        className="grid items-end gap-3 rounded-lg border p-3 sm:grid-cols-2"
                    >
                        <Field
                            id={'rate-label-' + i}
                            label="Fee description"
                            required
                            value={row.label}
                            onChange={(e) =>
                                form.setData(
                                    'rates',
                                    form.data.rates.map((item, j) =>
                                        j === i
                                            ? { ...item, label: e.target.value }
                                            : item,
                                    ),
                                )
                            }
                        />
                        <Field
                            id={'rate-amount-' + i}
                            label="Amount (PHP)"
                            type="number"
                            min="0"
                            step="0.01"
                            required
                            value={row.amount}
                            onChange={(e) =>
                                form.setData(
                                    'rates',
                                    form.data.rates.map((item, j) =>
                                        j === i
                                            ? {
                                                  ...item,
                                                  amount: e.target.value,
                                              }
                                            : item,
                                    ),
                                )
                            }
                        />
                        <Field
                            id={'rate-from-' + i}
                            label="Effective from"
                            type="date"
                            required
                            value={row.effective_from}
                            onChange={(e) =>
                                form.setData(
                                    'rates',
                                    form.data.rates.map((item, j) =>
                                        j === i
                                            ? {
                                                  ...item,
                                                  effective_from:
                                                      e.target.value,
                                              }
                                            : item,
                                    ),
                                )
                            }
                        />
                        <Field
                            id={'rate-until-' + i}
                            label="Effective until (optional)"
                            type="date"
                            value={row.effective_until ?? ''}
                            onChange={(e) =>
                                form.setData(
                                    'rates',
                                    form.data.rates.map((item, j) =>
                                        j === i
                                            ? {
                                                  ...item,
                                                  effective_until:
                                                      e.target.value || null,
                                              }
                                            : item,
                                    ),
                                )
                            }
                        />
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() =>
                                form.setData(
                                    'rates',
                                    form.data.rates.filter((_, j) => i !== j),
                                )
                            }
                        >
                            Remove fee
                        </Button>
                    </div>
                ))}
                <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                        form.setData('rates', [
                            ...form.data.rates,
                            {
                                label: '',
                                amount: '',
                                currency: 'PHP',
                                effective_from: '',
                                effective_until: null,
                            },
                        ])
                    }
                >
                    Add fee
                </Button>
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-2">
                <Field
                    id="listing-contact-email"
                    label="Public contact email"
                    type="email"
                    value={form.data.contact_email}
                    error={form.errors.contact_email}
                    onChange={(e) =>
                        form.setData('contact_email', e.target.value)
                    }
                />
                <Field
                    id="listing-contact-phone"
                    label="Public contact phone"
                    value={form.data.contact_phone}
                    error={form.errors.contact_phone}
                    onChange={(e) =>
                        form.setData('contact_phone', e.target.value)
                    }
                />
                <Field
                    id="listing-website"
                    label="Website"
                    type="url"
                    value={form.data.website}
                    error={form.errors.website}
                    onChange={(e) => form.setData('website', e.target.value)}
                />
                <Field
                    id="listing-source-name"
                    label="Information source / responsible office"
                    required
                    value={form.data.source_name}
                    error={form.errors.source_name}
                    onChange={(e) =>
                        form.setData('source_name', e.target.value)
                    }
                />
                <Field
                    id="listing-source-url"
                    label="Source link (optional)"
                    type="url"
                    value={form.data.source_url}
                    error={form.errors.source_url}
                    onChange={(e) => form.setData('source_url', e.target.value)}
                />
                <Field
                    id="listing-source-date"
                    label="Date source was checked"
                    required
                    type="date"
                    value={form.data.source_date}
                    error={form.errors.source_date}
                    onChange={(e) =>
                        form.setData('source_date', e.target.value)
                    }
                />
            </div>
            {kind === 'enterprise' && (
                <TextArea
                    id="listing-registration"
                    label="Registration / verification reference (for reviewers; not published)"
                    required
                    value={form.data.registration_reference ?? ''}
                    error={form.errors.registration_reference}
                    onChange={(value) =>
                        form.setData('registration_reference', value)
                    }
                />
            )}
            <ErrorList errors={form.errors} />
            <Button disabled={form.processing || !categories.length}>
                {form.processing
                    ? 'Saving…'
                    : initial
                      ? 'Save draft revision'
                      : 'Create draft'}
            </Button>
        </form>
    );
}
