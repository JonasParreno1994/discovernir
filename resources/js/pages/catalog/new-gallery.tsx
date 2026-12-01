import { useEffect, useRef, useState } from 'react';
import { Field } from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import PhotoDetailsFields, { emptyPhotoDetails } from './photo-details-fields';
import type { PhotoDetails } from './photo-details-fields';

export type SelectedPhoto = PhotoDetails & { clientId: number; photo: File };

function PhotoPreview({ photo, alt }: { photo: File; alt: string }) {
    const [src, setSrc] = useState('');

    useEffect(() => {
        const url = URL.createObjectURL(photo);
        setSrc(url);

        return () => URL.revokeObjectURL(url);
    }, [photo]);

    return (
        src && (
            <img
                src={src}
                alt={alt}
                className="aspect-video w-full rounded-md bg-muted object-contain sm:max-w-56"
            />
        )
    );
}

export default function NewGallery({
    photos,
    errors,
    onChange,
}: {
    photos: SelectedPhoto[];
    errors: Record<string, string | undefined>;
    onChange: (photos: SelectedPhoto[]) => void;
}) {
    const nextId = useRef(0);
    const [selectionError, setSelectionError] = useState('');

    function addFiles(files: File[]) {
        if (!files.length) return;

        const maxMegabyte = 1024 * 1024;
        const allFiles = [...photos.map(({ photo }) => photo), ...files];
        if (allFiles.length > 10) {
            setSelectionError('Choose up to 10 photos.');
        } else if (
            files.some(
                (file) =>
                    !/\.(jpe?g|png|webp)$/i.test(file.name) ||
                    file.size > 5 * maxMegabyte,
            )
        ) {
            setSelectionError(
                'Choose JPEG, PNG or WebP photos up to 5 MB each.',
            );
        } else if (
            allFiles.reduce((total, file) => total + file.size, 0) >
            7 * maxMegabyte
        ) {
            setSelectionError(
                'Choose up to 7 MB of photos for this upload. You can add more photos after saving.',
            );
        } else {
            setSelectionError('');
            onChange([
                ...photos,
                ...files.map((photo) => ({
                    ...emptyPhotoDetails,
                    photo,
                    clientId: nextId.current++,
                })),
            ]);
        }
    }

    return (
        <section
            className="min-w-0 space-y-4 rounded-lg border p-4"
            aria-labelledby="listing-gallery-title"
        >
            <h3 id="listing-gallery-title" className="font-medium">
                Photo And Gallery
            </h3>
            <p className="text-sm text-muted-foreground">
                Add up to 10 JPEG, PNG or WebP photos. Use 5 MB or less per
                photo and 7 MB or less total for this upload.
            </p>
            <Field
                id="listing-gallery"
                label="Choose Photos"
                type="file"
                accept=".jpg,.jpeg,.png,.webp"
                multiple
                error={selectionError || errors.photos}
                onChange={(event) => {
                    addFiles(Array.from(event.currentTarget.files ?? []));
                    event.currentTarget.value = '';
                }}
            />
            {photos.map((entry, index) => (
                <div
                    key={entry.clientId}
                    className="space-y-4 rounded-lg border p-4"
                >
                    <div className="flex flex-wrap items-center gap-4">
                        <PhotoPreview
                            photo={entry.photo}
                            alt={entry.alt_text || entry.photo.name}
                        />
                        <div className="min-w-0 space-y-2">
                            <p className="text-sm font-medium break-all">
                                {entry.photo.name}
                            </p>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    setSelectionError('');
                                    onChange(
                                        photos.filter(
                                            (photo) =>
                                                photo.clientId !==
                                                entry.clientId,
                                        ),
                                    );
                                }}
                            >
                                Remove Photo
                            </Button>
                        </div>
                    </div>
                    <PhotoDetailsFields
                        id={`listing-gallery-${entry.clientId}`}
                        optional
                        value={entry}
                        errors={errors}
                        errorPrefix={`photos.${index}.`}
                        onChange={(detail) =>
                            onChange(
                                photos.map((photo) =>
                                    photo.clientId === entry.clientId
                                        ? { ...photo, ...detail }
                                        : photo,
                                ),
                            )
                        }
                    />
                </div>
            ))}
        </section>
    );
}
