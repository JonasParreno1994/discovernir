import { router, useForm } from '@inertiajs/react';
import { Field, RegistryPage } from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import { destroy, store } from '@/routes/lgu-gallery';

type Photo = { id: number; caption: string; url: string };

export default function LguGallery({ photos }: { photos: Photo[] }) {
    const form = useForm<{ caption: string; photo: File | null }>({
        caption: '',
        photo: null,
    });

    return (
        <RegistryPage title="Public Gallery">
            <p className="text-sm text-muted-foreground">
                Photos appear on your city or municipality’s Explore by Address
                page.
            </p>
            <form
                className="grid max-w-xl gap-4 rounded-xl border p-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    const element = event.currentTarget;
                    form.post(store.url(), {
                        preserveScroll: true,
                        onSuccess: () => {
                            form.reset();
                            element.reset();
                        },
                    });
                }}
            >
                <Field
                    id="gallery-caption"
                    label="Caption"
                    value={form.data.caption}
                    maxLength={160}
                    required
                    error={form.errors.caption}
                    onChange={(event) =>
                        form.setData('caption', event.target.value)
                    }
                />
                <Field
                    id="gallery-photo"
                    label="Photo (JPG, PNG or WebP, up to 4 MB)"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    required
                    error={form.errors.photo}
                    onChange={(event) =>
                        form.setData('photo', event.target.files?.[0] ?? null)
                    }
                />
                <Button
                    type="submit"
                    disabled={form.processing || photos.length >= 12}
                    className="justify-self-start"
                >
                    Publish Photo
                </Button>
                <p className="text-sm text-muted-foreground">
                    {photos.length} of 12 photos
                </p>
            </form>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {photos.map((photo) => (
                    <li
                        key={photo.id}
                        className="overflow-hidden rounded-xl border"
                    >
                        <img
                            src={photo.url}
                            alt=""
                            loading="lazy"
                            className="aspect-video w-full object-cover"
                        />
                        <div className="space-y-2 p-3">
                            <p className="text-sm wrap-anywhere">
                                {photo.caption}
                            </p>
                            <Button
                                type="button"
                                variant="outline"
                                aria-label={`Remove photo: ${photo.caption}`}
                                onClick={() => {
                                    if (
                                        window.confirm(
                                            'Remove this photo from the public gallery?',
                                        )
                                    )
                                        router.delete(destroy.url(photo.id), {
                                            preserveScroll: true,
                                        });
                                }}
                            >
                                Remove
                            </Button>
                        </div>
                    </li>
                ))}
            </ul>
        </RegistryPage>
    );
}
