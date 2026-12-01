import { router, useForm } from '@inertiajs/react';
import { ArrowDown, ArrowUp, ImagePlus, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { ErrorList, Panel } from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
    destroy,
    reorder,
    store,
} from '@/routes/display-settings/hero-gallery';
import type { HeroPhoto } from '@/types/landing-page';

export default function HeroGallerySettings({
    photos,
    limit,
}: {
    photos: HeroPhoto[];
    limit: number;
}) {
    const input = useRef<HTMLInputElement>(null);
    const upload = useForm({ photo: null as File | null });
    const [removing, setRemoving] = useState<HeroPhoto | null>(null);
    const [updating, setUpdating] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const busy = updating || upload.processing;

    function move(index: number, direction: number) {
        const ids = photos.map((photo) => photo.id);
        const destination = index + direction;
        [ids[index], ids[destination]] = [ids[destination], ids[index]];

        setError(null);
        setUpdating(true);
        router.patch(
            reorder().url,
            { ids },
            {
                preserveScroll: true,
                onError: (errors) =>
                    setError(
                        errors.ids ?? 'The gallery order could not be updated.',
                    ),
                onFinish: () => setUpdating(false),
            },
        );
    }

    function remove(photo: HeroPhoto) {
        setError(null);
        setUpdating(true);
        router.delete(destroy(photo.id).url, {
            preserveScroll: true,
            onSuccess: () => setRemoving(null),
            onError: () => {
                setRemoving(null);
                setError('The photo could not be removed.');
            },
            onFinish: () => setUpdating(false),
        });
    }

    return (
        <Panel title="Hero Gallery">
            <p className="mb-4 text-sm text-muted-foreground">
                Upload up to {limit} pictures in the order they should appear.
                Gallery changes are published immediately.
            </p>
            {error && (
                <p role="alert" className="mb-4 text-sm text-destructive">
                    {error}
                </p>
            )}
            {photos.length > 0 ? (
                <ol className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {photos.map((photo, index) => (
                        <li
                            key={photo.id}
                            className="overflow-hidden rounded-lg border"
                        >
                            <img
                                src={photo.url}
                                alt={`Photo ${index + 1} Preview`}
                                loading="lazy"
                                className="aspect-[2/1] w-full object-cover"
                            />
                            <div className="flex items-center justify-between gap-2 p-2">
                                <span className="px-1 text-sm font-medium">
                                    Photo {index + 1}
                                </span>
                                <div className="flex gap-1">
                                    <Button
                                        type="button"
                                        size="icon"
                                        variant="ghost"
                                        disabled={busy || index === 0}
                                        aria-label={`Move Photo ${index + 1} Up`}
                                        onClick={() => move(index, -1)}
                                    >
                                        <ArrowUp aria-hidden="true" />
                                    </Button>
                                    <Button
                                        type="button"
                                        size="icon"
                                        variant="ghost"
                                        disabled={
                                            busy || index === photos.length - 1
                                        }
                                        aria-label={`Move Photo ${index + 1} Down`}
                                        onClick={() => move(index, 1)}
                                    >
                                        <ArrowDown aria-hidden="true" />
                                    </Button>
                                    <Button
                                        type="button"
                                        size="icon"
                                        variant="ghost"
                                        disabled={busy}
                                        aria-label={`Remove Photo ${index + 1}`}
                                        onClick={() => setRemoving(photo)}
                                    >
                                        <Trash2 aria-hidden="true" />
                                    </Button>
                                </div>
                            </div>
                        </li>
                    ))}
                </ol>
            ) : (
                <p className="mb-4 text-sm text-muted-foreground">
                    No Gallery Photos Yet
                </p>
            )}

            {photos.length < limit && (
                <form
                    className="space-y-3 border-t pt-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        upload.post(store().url, {
                            preserveScroll: true,
                            onSuccess: () => {
                                upload.reset();
                                if (input.current) input.current.value = '';
                            },
                        });
                    }}
                >
                    <Label htmlFor="hero-gallery-photo">Add A Hero Photo</Label>
                    <input
                        id="hero-gallery-photo"
                        ref={input}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        aria-describedby="hero-gallery-help"
                        className="block max-w-full text-sm file:mr-3 file:rounded-md file:border file:bg-muted file:px-3 file:py-2"
                        required
                        disabled={busy}
                        onChange={(event) =>
                            upload.setData(
                                'photo',
                                event.currentTarget.files?.[0] ?? null,
                            )
                        }
                    />
                    <p
                        id="hero-gallery-help"
                        className="text-xs text-muted-foreground"
                    >
                        PNG, JPG, or WebP up to 4 MB and 2,400 × 1,600 pixels.
                    </p>
                    <ErrorList errors={upload.errors} />
                    <Button type="submit" disabled={busy || !upload.data.photo}>
                        <ImagePlus aria-hidden="true" />{' '}
                        {upload.processing ? 'Uploading…' : 'Add Photo'}
                    </Button>
                </form>
            )}
            <Dialog
                open={removing !== null}
                onOpenChange={(open) => {
                    if (!open && !updating) setRemoving(null);
                }}
            >
                <DialogContent>
                    <DialogTitle>Remove Hero Photo?</DialogTitle>
                    <DialogDescription>
                        The photo will be removed from the landing page
                        carousel.
                    </DialogDescription>
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={updating}
                            >
                                Cancel
                            </Button>
                        </DialogClose>
                        <Button
                            type="button"
                            variant="destructive"
                            disabled={updating || !removing}
                            onClick={() => {
                                if (removing) remove(removing);
                            }}
                        >
                            Remove Photo
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </Panel>
    );
}
