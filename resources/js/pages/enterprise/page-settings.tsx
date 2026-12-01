import { Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import {
    ErrorList,
    Field,
    Panel,
    RegistryPage,
} from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { index as offers } from '@/routes/enterprise/offers';
import type {
    EnterprisePageContent,
    EnterprisePagePhoto,
} from '@/types/enterprise-page';

type ManagedPhoto = EnterprisePagePhoto & {
    cover_url: string;
    remove_url: string;
};

function Gallery({
    photos,
    photoLimit,
    uploadUrl,
}: {
    photos: ManagedPhoto[];
    photoLimit: number;
    uploadUrl: string;
}) {
    const upload = useForm({ photo: null as File | null, alt_text: '' });
    const [busy, setBusy] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    function changePhoto(method: 'patch' | 'delete', url: string) {
        setBusy(true);
        setErrors({});
        router.visit(url, {
            method,
            preserveScroll: true,
            preserveState: true,
            onError: setErrors,
            onFinish: () => setBusy(false),
        });
    }

    return (
        <Panel title="Cover Photo and Gallery">
            <p className="mb-4 text-sm text-muted-foreground">
                Add up to {photoLimit} photos. The cover appears first. Gallery
                changes apply immediately when the gallery is visible.
            </p>
            <ErrorList errors={errors} />
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {photos.map((photo, index) => (
                    <li
                        key={photo.reference}
                        className="overflow-hidden rounded-lg border"
                    >
                        <img
                            src={photo.url}
                            alt={photo.alt_text}
                            className="aspect-video w-full object-cover"
                        />
                        <div className="space-y-3 p-3 text-sm">
                            <p className="break-words">{photo.alt_text}</p>
                            <div className="flex flex-wrap items-center gap-2">
                                {index === 0 ? (
                                    <span className="font-medium">
                                        Cover photo
                                    </span>
                                ) : (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        disabled={busy || upload.processing}
                                        onClick={() =>
                                            changePhoto(
                                                'patch',
                                                photo.cover_url,
                                            )
                                        }
                                    >
                                        Set as Cover
                                    </Button>
                                )}
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    aria-label={`Remove photo: ${photo.alt_text}`}
                                    disabled={busy || upload.processing}
                                    onClick={() => {
                                        if (
                                            window.confirm(
                                                'Remove this gallery photo?',
                                            )
                                        )
                                            changePhoto(
                                                'delete',
                                                photo.remove_url,
                                            );
                                    }}
                                >
                                    Remove
                                </Button>
                            </div>
                        </div>
                    </li>
                ))}
            </ul>
            {photos.length < photoLimit && (
                <form
                    className="mt-4 space-y-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        const uploadForm = event.currentTarget;
                        upload.post(uploadUrl, {
                            preserveScroll: true,
                            onSuccess: () => {
                                upload.reset();
                                uploadForm.reset();
                            },
                        });
                    }}
                >
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field
                            id="gallery-photo"
                            label="Photo (JPG, PNG or WebP, up to 4 MB)"
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            required
                            onChange={(event) =>
                                upload.setData(
                                    'photo',
                                    event.target.files?.[0] ?? null,
                                )
                            }
                        />
                        <Field
                            id="gallery-alt-text"
                            label="Photo description for screen readers"
                            required
                            maxLength={200}
                            value={upload.data.alt_text}
                            onChange={(event) =>
                                upload.setData('alt_text', event.target.value)
                            }
                        />
                    </div>
                    <ErrorList errors={upload.errors} />
                    <Button disabled={busy || upload.processing}>
                        Add Photo
                    </Button>
                </form>
            )}
        </Panel>
    );
}

export default function PageSettings({
    enterpriseName,
    content,
    version,
    photos,
    photoLimit,
    publicUrl,
    hasPublishedListing,
    updateUrl,
    uploadUrl,
    adminIndexUrl,
}: {
    enterpriseName: string;
    content: EnterprisePageContent;
    version: number;
    photos: ManagedPhoto[];
    photoLimit: number;
    publicUrl: string;
    hasPublishedListing: boolean;
    updateUrl: string;
    uploadUrl: string;
    adminIndexUrl: string | null;
}) {
    const form = useForm({
        version,
        heading: content.heading ?? '',
        tagline: content.tagline ?? '',
        about: content.about ?? '',
        footer: content.footer ?? '',
        email: content.email ?? '',
        phone: content.phone ?? '',
        website: content.website ?? '',
        show_gallery: content.show_gallery ?? true,
        services: (content.services ?? []).map((service) => ({
            name: service.name,
            description: service.description ?? '',
            price: String(service.price ?? ''),
        })),
    });

    return (
        <RegistryPage
            title="Enterprise Page Settings"
            description={enterpriseName}
        >
            <div className="flex flex-wrap items-center gap-3">
                {adminIndexUrl ? (
                    <Button variant="outline" asChild>
                        <Link href={adminIndexUrl}>All Enterprises</Link>
                    </Button>
                ) : (
                    <Button variant="outline" asChild>
                        <Link href={offers({ query: { section: 'services' } })}>
                            Manage Services
                        </Link>
                    </Button>
                )}
                <Button variant="outline" asChild>
                    <a href={publicUrl} target="_blank" rel="noreferrer">
                        View Public Profile
                    </a>
                </Button>
                {!hasPublishedListing && (
                    <p className="text-sm text-muted-foreground">
                        These page settings appear on your public profile once
                        the LGU approves and publishes your catalog listing.
                    </p>
                )}
            </div>
            <form
                className="space-y-6"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.patch(updateUrl, {
                        preserveScroll: true,
                        onSuccess: (page) => {
                            const savedVersion = page.props.version;
                            if (typeof savedVersion === 'number')
                                form.setData('version', savedVersion);
                        },
                    });
                }}
            >
                <Panel title="Page Header and About">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field
                            id="page-heading"
                            label="Page heading"
                            placeholder={enterpriseName}
                            maxLength={120}
                            value={form.data.heading}
                            onChange={(event) =>
                                form.setData('heading', event.target.value)
                            }
                        />
                        <Field
                            id="page-tagline"
                            label="Tagline"
                            maxLength={200}
                            value={form.data.tagline}
                            onChange={(event) =>
                                form.setData('tagline', event.target.value)
                            }
                        />
                        <label className="grid gap-2 text-sm font-medium sm:col-span-2">
                            About the business
                            <Textarea
                                maxLength={3000}
                                rows={4}
                                value={form.data.about}
                                onChange={(event) =>
                                    form.setData('about', event.target.value)
                                }
                            />
                        </label>
                        <label className="flex items-center gap-2 text-sm sm:col-span-2">
                            <input
                                type="checkbox"
                                checked={form.data.show_gallery}
                                onChange={(event) =>
                                    form.setData(
                                        'show_gallery',
                                        event.target.checked,
                                    )
                                }
                            />
                            Show cover photo and gallery
                        </label>
                    </div>
                </Panel>
                <Panel title="Public Contact and Footer">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field
                            id="page-email"
                            label="Public email"
                            type="email"
                            maxLength={254}
                            value={form.data.email}
                            onChange={(event) =>
                                form.setData('email', event.target.value)
                            }
                        />
                        <Field
                            id="page-phone"
                            label="Public phone"
                            type="tel"
                            maxLength={40}
                            value={form.data.phone}
                            onChange={(event) =>
                                form.setData('phone', event.target.value)
                            }
                        />
                        <Field
                            id="page-website"
                            label="Website"
                            type="url"
                            placeholder="https://example.com"
                            maxLength={500}
                            value={form.data.website}
                            onChange={(event) =>
                                form.setData('website', event.target.value)
                            }
                        />
                        <label className="grid gap-2 text-sm font-medium sm:col-span-2">
                            Footer text
                            <Textarea
                                maxLength={600}
                                rows={3}
                                value={form.data.footer}
                                onChange={(event) =>
                                    form.setData('footer', event.target.value)
                                }
                            />
                        </label>
                    </div>
                </Panel>
                {adminIndexUrl && (
                    <Panel title="Services and Amenities">
                        <p className="mb-4 text-sm text-muted-foreground">
                            List services and optional rates visitors can
                            inquire about.
                        </p>
                        <div className="space-y-4">
                            {form.data.services.map((service, index) => (
                                <fieldset
                                    key={index}
                                    className="space-y-3 rounded-lg border p-4"
                                >
                                    <legend className="px-1 text-sm font-medium">
                                        Service {index + 1}
                                    </legend>
                                    <div className="grid gap-3 sm:grid-cols-2">
                                        <Field
                                            id={`service-name-${index}`}
                                            label="Name"
                                            required
                                            maxLength={120}
                                            value={service.name}
                                            onChange={(event) =>
                                                form.setData(
                                                    `services.${index}.name`,
                                                    event.target.value,
                                                )
                                            }
                                        />
                                        <Field
                                            id={`service-price-${index}`}
                                            label="Rate (PHP)"
                                            type="number"
                                            min={0}
                                            max={99999999.99}
                                            step="0.01"
                                            value={service.price}
                                            onChange={(event) =>
                                                form.setData(
                                                    `services.${index}.price`,
                                                    event.target.value,
                                                )
                                            }
                                        />
                                    </div>
                                    <label className="grid gap-2 text-sm font-medium">
                                        Description
                                        <Textarea
                                            maxLength={600}
                                            value={service.description}
                                            onChange={(event) =>
                                                form.setData(
                                                    `services.${index}.description`,
                                                    event.target.value,
                                                )
                                            }
                                        />
                                    </label>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        onClick={() =>
                                            form.setData(
                                                'services',
                                                form.data.services.filter(
                                                    (_, position) =>
                                                        position !== index,
                                                ),
                                            )
                                        }
                                    >
                                        Remove Service
                                    </Button>
                                </fieldset>
                            ))}
                            <Button
                                type="button"
                                variant="outline"
                                disabled={form.data.services.length >= 20}
                                onClick={() =>
                                    form.setData('services', [
                                        ...form.data.services,
                                        {
                                            name: '',
                                            description: '',
                                            price: '',
                                        },
                                    ])
                                }
                            >
                                Add Service
                            </Button>
                        </div>
                    </Panel>
                )}
                <ErrorList errors={form.errors} />
                <Button disabled={form.processing}>Save Page Settings</Button>
            </form>
            <Gallery
                photos={photos}
                photoLimit={photoLimit}
                uploadUrl={uploadUrl}
            />
        </RegistryPage>
    );
}
