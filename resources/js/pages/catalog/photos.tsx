import { router, useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { ErrorList, Field, Panel, SelectField } from '@/components/registry-ui';
import { destroy, show, store } from '@/routes/catalog/media';
import type { Photo, Revision } from '@/types/catalog';
export default function Photos({
    listingId,
    revision,
    media,
    editable,
}: {
    listingId: number;
    revision: Revision;
    media: Photo[];
    editable: boolean;
}) {
    const form = useForm({
        photo: null as File | null,
        alt_text: '',
        credit: '',
        license: 'owned',
        source_url: '',
        rights_confirmed: false,
        revision_id: revision.id,
        lock_version: revision.lock_version,
    });
    return (
        <Panel title="Photos and rights">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {media.map((photo) => (
                    <figure
                        key={photo.id}
                        className="space-y-2 rounded-lg border p-3"
                    >
                        <img
                            className="aspect-video w-full rounded object-cover"
                            src={show(photo.id).url}
                            alt={photo.alt_text}
                            loading="lazy"
                        />
                        <figcaption className="text-sm">
                            {photo.credit} · {photo.license}
                        </figcaption>
                        {editable && (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() =>
                                    router.delete(
                                        destroy({
                                            listing: listingId,
                                            media: photo.id,
                                        }).url,
                                        {
                                            data: {
                                                revision_id: revision.id,
                                                lock_version:
                                                    revision.lock_version,
                                            },
                                            preserveScroll: true,
                                        },
                                    )
                                }
                            >
                                Remove from draft
                            </Button>
                        )}
                    </figure>
                ))}
            </div>
            {!media.length && <p>No photos on this revision.</p>}
            {editable && (
                <form
                    className="mt-6 space-y-4 border-t pt-5"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post(store(listingId).url, {
                            forceFormData: true,
                            preserveScroll: true,
                        });
                    }}
                >
                    <p className="text-sm text-muted-foreground">
                        JPEG, PNG or WebP; up to 5 MB and 5,000 × 5,000 pixels.
                        Add up to 10 photos. Photos are processed before
                        storage.
                    </p>
                    <Field
                        id="catalog-photo"
                        label="Photo"
                        type="file"
                        accept=".jpg,.jpeg,.png,.webp"
                        required
                        onChange={(e) =>
                            form.setData('photo', e.target.files?.[0] ?? null)
                        }
                        error={form.errors.photo}
                    />
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field
                            id="photo-alt"
                            label="Image description (alt text)"
                            required
                            value={form.data.alt_text}
                            onChange={(e) =>
                                form.setData('alt_text', e.target.value)
                            }
                            error={form.errors.alt_text}
                        />
                        <Field
                            id="photo-credit"
                            label="Photographer / rights holder credit"
                            required
                            value={form.data.credit}
                            onChange={(e) =>
                                form.setData('credit', e.target.value)
                            }
                            error={form.errors.credit}
                        />
                        <SelectField
                            id="photo-license"
                            label="Rights / license"
                            value={form.data.license}
                            onChange={(e) =>
                                form.setData('license', e.target.value)
                            }
                        >
                            <option value="owned">
                                Owned by our organization
                            </option>
                            <option value="permission">
                                Permission obtained
                            </option>
                            <option value="CC0">CC0</option>
                            <option value="CC-BY-4.0">CC BY 4.0</option>
                            <option value="CC-BY-SA-4.0">CC BY-SA 4.0</option>
                        </SelectField>
                        <Field
                            id="photo-source"
                            label="Source / license link"
                            type="url"
                            value={form.data.source_url}
                            onChange={(e) =>
                                form.setData('source_url', e.target.value)
                            }
                            error={form.errors.source_url}
                        />
                    </div>
                    <label className="flex items-start gap-2 text-sm">
                        <input
                            type="checkbox"
                            required
                            checked={form.data.rights_confirmed}
                            onChange={(e) =>
                                form.setData(
                                    'rights_confirmed',
                                    e.target.checked,
                                )
                            }
                        />
                        I confirm our organization has permission to publish
                        this photo under the stated rights.
                    </label>
                    <ErrorList errors={form.errors} />
                    <Button disabled={form.processing || !form.data.photo}>
                        {form.progress
                            ? 'Uploading ' + form.progress.percentage + '%'
                            : 'Add photo'}
                    </Button>
                </form>
            )}
        </Panel>
    );
}
