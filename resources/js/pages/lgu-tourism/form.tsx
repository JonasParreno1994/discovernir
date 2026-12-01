import { Link, useForm } from '@inertiajs/react';
import {
    Field,
    Panel,
    RegistryPage,
    SelectField,
} from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { destroy, index, store, update } from '@/routes/lgu-tourism';
import type { EntryKind, OfficeTourismEntry } from '@/types/lgu-tourism';

export default function LguTourismForm({
    entry,
    kind,
    kinds,
    returnQuery,
    canDelete,
    canPublish,
}: {
    entry: OfficeTourismEntry | null;
    kind: EntryKind;
    kinds: { value: EntryKind; label: string }[];
    returnQuery: { view?: 'products'; month?: string };
    canDelete: boolean;
    canPublish: boolean;
}) {
    const form = useForm({
        kind,
        title: entry?.title ?? '',
        description: entry?.description ?? '',
        location: entry?.location ?? '',
        start_date: entry?.start_date ?? '',
        end_date: entry?.end_date ?? '',
        start_time: entry?.start_time ?? '',
        end_time: entry?.end_time ?? '',
        ...(canPublish ? { is_public: entry?.is_public ?? false } : {}),
    });
    const removal = useForm({});
    const product = kind === 'product';
    const label = product ? 'Product' : 'Calendar Entry';
    const busy = form.processing || removal.processing;

    return (
        <RegistryPage title={`${entry ? 'Edit' : 'Add'} ${label}`}>
            <Panel title={`${label} Details`}>
                <form
                    className="max-w-2xl space-y-5"
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (entry) form.patch(update(entry.id).url);
                        else form.post(store().url);
                    }}
                >
                    {!product && (
                        <SelectField
                            id="entry-kind"
                            label="Type"
                            value={form.data.kind}
                            error={form.errors.kind}
                            onChange={(event) =>
                                form.setData(
                                    'kind',
                                    event.target.value as EntryKind,
                                )
                            }
                        >
                            {kinds.map((option) => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </SelectField>
                    )}
                    <Field
                        id="entry-title"
                        label={product ? 'Product name' : 'Title'}
                        value={form.data.title}
                        error={form.errors.title}
                        onChange={(event) =>
                            form.setData('title', event.target.value)
                        }
                        maxLength={160}
                        required
                    />
                    {!product && (
                        <fieldset className="space-y-3">
                            <legend className="text-sm font-semibold">
                                Schedule
                            </legend>
                            <p className="text-sm text-muted-foreground">
                                Enter times in Philippine Standard Time.
                            </p>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <Field
                                    id="entry-start-date"
                                    type="date"
                                    label="Start date"
                                    value={form.data.start_date}
                                    error={form.errors.start_date}
                                    onChange={(event) =>
                                        form.setData(
                                            'start_date',
                                            event.target.value,
                                        )
                                    }
                                    min="1000-01-01"
                                    max="9999-12-31"
                                    required
                                />
                                <Field
                                    id="entry-end-date"
                                    type="date"
                                    label="End date (optional)"
                                    value={form.data.end_date}
                                    error={form.errors.end_date}
                                    onChange={(event) =>
                                        form.setData(
                                            'end_date',
                                            event.target.value,
                                        )
                                    }
                                    min={form.data.start_date || '1000-01-01'}
                                    max="9999-12-31"
                                />
                                <Field
                                    id="entry-start-time"
                                    type="time"
                                    label="Start time (optional)"
                                    value={form.data.start_time}
                                    error={form.errors.start_time}
                                    onChange={(event) =>
                                        form.setData(
                                            'start_time',
                                            event.target.value,
                                        )
                                    }
                                />
                                <Field
                                    id="entry-end-time"
                                    type="time"
                                    label="End time (optional)"
                                    value={form.data.end_time}
                                    error={form.errors.end_time}
                                    onChange={(event) =>
                                        form.setData(
                                            'end_time',
                                            event.target.value,
                                        )
                                    }
                                />
                            </div>
                        </fieldset>
                    )}
                    <Field
                        id="entry-location"
                        label={
                            product
                                ? 'Where to find it (optional)'
                                : 'Venue (optional)'
                        }
                        value={form.data.location}
                        error={form.errors.location}
                        onChange={(event) =>
                            form.setData('location', event.target.value)
                        }
                        maxLength={200}
                    />
                    <div className="space-y-2">
                        <Label htmlFor="entry-description">
                            Description (optional)
                        </Label>
                        <Textarea
                            id="entry-description"
                            value={form.data.description}
                            onChange={(event) =>
                                form.setData('description', event.target.value)
                            }
                            maxLength={4000}
                            aria-invalid={!!form.errors.description}
                            aria-describedby={
                                form.errors.description
                                    ? 'entry-description-error'
                                    : undefined
                            }
                        />
                        {form.errors.description && (
                            <p
                                id="entry-description-error"
                                className="text-sm text-destructive"
                            >
                                {form.errors.description}
                            </p>
                        )}
                    </div>
                    {canPublish && (
                        <div className="space-y-2 rounded-lg border p-4">
                            <Label className="flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    checked={form.data.is_public ?? false}
                                    onChange={(event) =>
                                        form.setData(
                                            'is_public',
                                            event.target.checked,
                                        )
                                    }
                                    aria-describedby="visibility-note"
                                />
                                Show in Explore by Address
                            </Label>
                            <p
                                id="visibility-note"
                                className="text-sm text-muted-foreground"
                            >
                                Visitors can see this entry when they select
                                your city or municipality.
                            </p>
                            {form.errors.is_public && (
                                <p
                                    role="alert"
                                    className="text-sm text-destructive"
                                >
                                    {form.errors.is_public}
                                </p>
                            )}
                        </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                        <Button type="submit" disabled={busy}>
                            {entry ? 'Save Changes' : `Add ${label}`}
                        </Button>
                        <Button variant="outline" asChild>
                            <Link href={index({ query: returnQuery })}>
                                Cancel
                            </Link>
                        </Button>
                        {entry && canDelete && (
                            <Button
                                type="button"
                                variant="destructive"
                                className="sm:ml-auto"
                                disabled={busy}
                                onClick={() => {
                                    if (
                                        window.confirm(
                                            `Remove “${entry.title}”?`,
                                        )
                                    )
                                        removal.delete(destroy(entry.id).url);
                                }}
                            >
                                Remove {label}
                            </Button>
                        )}
                    </div>
                </form>
            </Panel>
        </RegistryPage>
    );
}
