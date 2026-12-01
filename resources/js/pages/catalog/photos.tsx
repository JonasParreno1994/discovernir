import { router, useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { ErrorList, Field, Panel } from '@/components/registry-ui';
import { destroy, show, store } from '@/routes/catalog/media';
import type { Photo, Revision } from '@/types/catalog';
import PhotoDetailsFields, { emptyPhotoDetails } from './photo-details-fields';
export default function Photos({
    listingId,
    revision,
    media,
    editable,
    title,
    kind,
}: {
    listingId: number;
    revision: Revision;
    media: Photo[];
    editable: boolean;
    title: string;
    kind: string;
}) {
    const isAttraction = kind === 'attraction';
    const form = useForm({
        photo: null as File | null,
        ...emptyPhotoDetails,
        ...(isAttraction ? {} : { license: 'owned', rights_confirmed: false }),
        revision_id: revision.id,
        lock_version: revision.lock_version,
    });
    return (
        <Panel title={title}>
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
                        {(photo.credit || photo.license) && (
                            <figcaption className="text-sm">
                                {[photo.credit, photo.license]
                                    .filter(Boolean)
                                    .join(' · ')}
                            </figcaption>
                        )}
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
                                Remove From Draft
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
                    <PhotoDetailsFields
                        id="photo"
                        optional={isAttraction}
                        value={form.data}
                        errors={form.errors}
                        onChange={(detail) =>
                            form.setData((data) => ({ ...data, ...detail }))
                        }
                    />
                    <ErrorList errors={form.errors} />
                    <Button disabled={form.processing || !form.data.photo}>
                        {form.progress
                            ? 'Uploading ' + form.progress.percentage + '%'
                            : 'Add Photo'}
                    </Button>
                </form>
            )}
        </Panel>
    );
}
