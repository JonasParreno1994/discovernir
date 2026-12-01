import { formatUiLabel } from '@/lib/utils';
import { useForm, usePage } from '@inertiajs/react';
import LguLocationPicker from '@/components/lgu-location-picker';
import { Button } from '@/components/ui/button';
import { Field, SelectField, ErrorList } from '@/components/registry-ui';
import { store, update } from '@/routes/catalog';
import type {
    LguMapLocation,
    Choice,
    ListingData,
    Revision,
} from '@/types/catalog';
import NewGallery from './new-gallery';
import type { SelectedPhoto } from './new-gallery';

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
    activityOptions = {},
    barangays,
    locationLgu,
    initial,
    listingId,
    canPublish = false,
}: {
    kind: string;
    categories: Choice[];
    activityOptions?: Record<string, string>;
    barangays: Choice[];
    locationLgu?: LguMapLocation | null;
    initial?: Revision;
    listingId?: number;
    canPublish?: boolean;
}) {
    const { options } = usePage().props;
    const isAttraction = kind === 'attraction';
    const creatingAttraction = isAttraction && !listingId;
    const text = (key: keyof ListingData) => {
        const value = initial?.data[key];
        return typeof value === 'string' || typeof value === 'number'
            ? String(value)
            : '';
    };
    const form = useForm<
        ListingData & {
            revision_id?: number;
            lock_version?: number;
            photos?: SelectedPhoto[];
            publication_consent?: boolean;
            feature_on_landing?: boolean;
        }
    >({
        title: initial?.title ?? '',
        category_id: initial?.data.category_id ?? '',
        description: text('description'),
        ...(isAttraction ? { activities: initial?.data.activities ?? [] } : {}),
        barangay_id: initial?.data.barangay_id ?? '',
        address: text('address'),
        latitude: text('latitude') || initial?.latitude || '',
        longitude: text('longitude') || initial?.longitude || '',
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
        ...(creatingAttraction ? { photos: [] } : {}),
        ...(canPublish
            ? { publication_consent: false, feature_on_landing: false }
            : {}),
        ...(kind === 'enterprise'
            ? {
                  registration_reference: initial?.registration_reference ?? '',
                  room_count: text('room_count'),
                  guest_capacity: text('guest_capacity'),
              }
            : {}),
        ...(initial
            ? { revision_id: initial.id, lock_version: initial.lock_version }
            : {}),
    });
    const isClosed = ['temporarily_closed', 'permanently_closed'].includes(
        form.data.operating_status,
    );
    return (
        <form
            className="space-y-6"
            onSubmit={(e) => {
                e.preventDefault();
                if (listingId) {
                    form.patch(update(listingId).url);
                } else {
                    const publish =
                        canPublish &&
                        e.nativeEvent instanceof SubmitEvent &&
                        e.nativeEvent.submitter instanceof HTMLButtonElement &&
                        e.nativeEvent.submitter.value === 'publish';
                    form.transform(
                        ({
                            photos,
                            publication_consent,
                            feature_on_landing,
                            ...data
                        }) => ({
                            ...data,
                            ...(photos?.length
                                ? {
                                      photos: photos.map(
                                          ({ clientId: _clientId, ...entry }) =>
                                              entry,
                                      ),
                                  }
                                : {}),
                            ...(publish
                                ? {
                                      publish_now: true,
                                      publication_consent,
                                      feature_on_landing,
                                  }
                                : {}),
                        }),
                    );
                    form.post(store(kind).url, {
                        queryStringArrayFormat: 'indices',
                    });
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
                    label={isAttraction ? 'Attraction Name' : 'Listing Name'}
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
                    <option value="">Select A Category</option>
                    {categories.map((row) => (
                        <option key={row.id} value={row.id}>
                            {row.name}
                        </option>
                    ))}
                </SelectField>
            </div>
            {isAttraction && (
                <fieldset className="space-y-2">
                    <legend className="text-sm font-medium">
                        Available Activities
                    </legend>
                    <div className="grid gap-2 sm:grid-cols-3">
                        {Object.entries(activityOptions).map(([key, label]) => (
                            <label
                                key={key}
                                className="flex items-center gap-2 text-sm"
                            >
                                <input
                                    type="checkbox"
                                    checked={form.data.activities?.includes(
                                        key,
                                    )}
                                    onChange={(event) => {
                                        const activities =
                                            form.data.activities ?? [];
                                        form.setData(
                                            'activities',
                                            event.target.checked
                                                ? [...activities, key]
                                                : activities.filter(
                                                      (activity) =>
                                                          activity !== key,
                                                  ),
                                        );
                                    }}
                                />
                                {label}
                            </label>
                        ))}
                    </div>
                </fieldset>
            )}
            <TextArea
                id="listing-description"
                label="Description"
                required
                value={form.data.description}
                error={form.errors.description}
                onChange={(value) => form.setData('description', value)}
            />
            {!isAttraction && (
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field
                        id="room-count"
                        label="Room Count"
                        type="number"
                        min={0}
                        max={1000000}
                        value={form.data.room_count}
                        error={form.errors.room_count}
                        onChange={(event) =>
                            form.setData('room_count', event.target.value)
                        }
                    />
                    <Field
                        id="guest-capacity"
                        label="Guest Capacity"
                        type="number"
                        min={0}
                        max={1000000}
                        value={form.data.guest_capacity}
                        error={form.errors.guest_capacity}
                        onChange={(event) =>
                            form.setData('guest_capacity', event.target.value)
                        }
                    />
                </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
                <Field
                    id="listing-address"
                    label={
                        isAttraction
                            ? 'Address Or Nearby Landmark'
                            : 'Location / Street Address'
                    }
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
                    <option value="">Not Specified</option>
                    {barangays.map((row) => (
                        <option key={row.id} value={row.id}>
                            {row.name}
                        </option>
                    ))}
                </SelectField>
                {!isAttraction && (
                    <>
                        <Field
                            id="listing-latitude"
                            label="Latitude"
                            type="number"
                            min="-90"
                            max="90"
                            step="0.0000001"
                            value={form.data.latitude}
                            error={form.errors.latitude}
                            onChange={(e) =>
                                form.setData('latitude', e.target.value)
                            }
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
                            onChange={(e) =>
                                form.setData('longitude', e.target.value)
                            }
                        />
                        <SelectField
                            id="listing-accuracy"
                            label="Location Accuracy"
                            value={form.data.location_accuracy}
                            error={form.errors.location_accuracy}
                            onChange={(e) =>
                                form.setData(
                                    'location_accuracy',
                                    e.target.value,
                                )
                            }
                        >
                            <option value="">Not Specified</option>
                            {options.locationAccuracies.map((value) => (
                                <option key={value} value={value}>
                                    {formatUiLabel(value)}
                                </option>
                            ))}
                        </SelectField>
                    </>
                )}
                {isAttraction && (
                    <div className="sm:col-span-2">
                        <LguLocationPicker
                            lgu={locationLgu}
                            latitude={form.data.latitude}
                            longitude={form.data.longitude}
                            errors={form.errors}
                            onChange={(coordinates) => {
                                form.setData((data) => ({
                                    ...data,
                                    ...coordinates,
                                    location_accuracy: coordinates.latitude
                                        ? 'approximate'
                                        : '',
                                }));
                                form.clearErrors(
                                    'latitude',
                                    'longitude',
                                    'location_accuracy',
                                );
                            }}
                        />
                    </div>
                )}
                <SelectField
                    id="listing-operating-status"
                    label="Operating Status"
                    value={form.data.operating_status}
                    error={form.errors.operating_status}
                    onChange={(e) =>
                        form.setData('operating_status', e.target.value)
                    }
                >
                    {options.operatingStatuses.map((value) => (
                        <option key={value} value={value}>
                            {formatUiLabel(value)}
                        </option>
                    ))}
                </SelectField>
            </div>
            {(!isAttraction ||
                isClosed ||
                form.data.closure_reason ||
                form.errors.closure_reason) && (
                <TextArea
                    id="listing-closure"
                    label="Closure Reason (Required For Closed Listings)"
                    required={isAttraction && isClosed}
                    value={form.data.closure_reason}
                    error={form.errors.closure_reason}
                    onChange={(value) => form.setData('closure_reason', value)}
                />
            )}
            <TextArea
                id="listing-accessibility"
                label="Accessibility Information"
                value={form.data.accessibility}
                error={form.errors.accessibility}
                onChange={(value) => form.setData('accessibility', value)}
            />
            {(['facilities', 'services'] as const).map((key) => (
                <fieldset key={key} className="space-y-3 rounded-lg border p-4">
                    <legend className="px-1 font-medium">
                        {key === 'facilities'
                            ? 'Facilities And Amenities'
                            : 'Services Offered'}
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
                        Add {key === 'facilities' ? 'Facility' : 'Service'}
                    </Button>
                </fieldset>
            ))}
            <fieldset className="space-y-4 rounded-lg border p-4">
                <legend className="px-1 font-medium">Operating Hours</legend>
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
                            Remove Hours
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
                    Add Opening Day
                </Button>
            </fieldset>
            <fieldset className="space-y-4 rounded-lg border p-4">
                <legend className="px-1 font-medium">
                    Published Fees (PHP)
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
                            label="Fee Description"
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
                            label="Effective From"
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
                            label="Effective Until (Optional)"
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
                            Remove Fee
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
                    Add Fee
                </Button>
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-2">
                <Field
                    id="listing-contact-email"
                    label="Public Contact Email"
                    type="email"
                    value={form.data.contact_email}
                    error={form.errors.contact_email}
                    onChange={(e) =>
                        form.setData('contact_email', e.target.value)
                    }
                />
                <Field
                    id="listing-contact-phone"
                    label="Public Contact Phone"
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
                    label="Information Source / Responsible Office"
                    required
                    value={form.data.source_name}
                    error={form.errors.source_name}
                    onChange={(e) =>
                        form.setData('source_name', e.target.value)
                    }
                />
                <Field
                    id="listing-source-url"
                    label="Source Link (Optional)"
                    type="url"
                    value={form.data.source_url}
                    error={form.errors.source_url}
                    onChange={(e) => form.setData('source_url', e.target.value)}
                />
                <Field
                    id="listing-source-date"
                    label="Date Source Was Checked"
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
                    label="Registration / Verification Reference (For Reviewers; Not Published)"
                    required
                    value={form.data.registration_reference ?? ''}
                    error={form.errors.registration_reference}
                    onChange={(value) =>
                        form.setData('registration_reference', value)
                    }
                />
            )}
            {creatingAttraction && (
                <NewGallery
                    photos={form.data.photos ?? []}
                    errors={form.errors}
                    onChange={(photos) => form.setData('photos', photos)}
                />
            )}
            {canPublish && (
                <div className="rounded-lg border p-4">
                    <label className="flex items-start gap-2 text-sm font-medium">
                        <input
                            type="checkbox"
                            checked={form.data.feature_on_landing ?? false}
                            onChange={(event) =>
                                form.setData(
                                    'feature_on_landing',
                                    event.target.checked,
                                )
                            }
                            aria-describedby="feature-on-landing-help"
                        />
                        Feature on Landing Page
                    </label>
                    <p
                        id="feature-on-landing-help"
                        className="mt-1 text-sm text-muted-foreground"
                    >
                        Takes effect when you publish from this form. Each LGU
                        can feature one spot, so this replaces your current
                        selection.
                    </p>
                </div>
            )}
            {canPublish && (
                <label className="flex items-start gap-2 text-sm">
                    <input
                        type="checkbox"
                        checked={form.data.publication_consent ?? false}
                        onChange={(event) =>
                            form.setData(
                                'publication_consent',
                                event.target.checked,
                            )
                        }
                    />
                    I confirm this attraction’s information may be published and
                    our organization has permission to publish its photos.
                </label>
            )}
            <ErrorList errors={form.errors} />
            {form.progress && (
                <p role="status" className="text-sm text-muted-foreground">
                    Uploading Photos {form.progress.percentage}%
                </p>
            )}
            <div className="flex flex-wrap gap-2">
                <Button
                    type="submit"
                    variant={canPublish ? 'outline' : 'default'}
                    disabled={form.processing || !categories.length}
                >
                    {form.processing
                        ? 'Saving…'
                        : initial
                          ? 'Save Draft Revision'
                          : 'Save Draft'}
                </Button>
                {canPublish && (
                    <Button
                        type="submit"
                        value="publish"
                        disabled={
                            form.processing ||
                            !categories.length ||
                            !form.data.publication_consent
                        }
                    >
                        Publish Attraction
                    </Button>
                )}
            </div>
        </form>
    );
}
