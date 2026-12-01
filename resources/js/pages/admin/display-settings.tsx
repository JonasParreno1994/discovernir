import { Link, useForm } from '@inertiajs/react';
import { ArrowUpRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import HeroGallerySettings from '@/components/hero-gallery-settings';
import PublicHeaderBrand from '@/components/public-header-brand';
import {
    ErrorList,
    Field,
    Panel,
    RegistryPage,
    SelectField,
} from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { home } from '@/routes';
import { update } from '@/routes/display-settings';
import { index as enterprisePages } from '@/routes/display-settings/enterprise-pages';
import type { HeaderLogoSize, LandingPageDisplay } from '@/types/landing-page';

const landingFields = [
    { key: 'hero_title', label: 'Main Heading', maxLength: 100 },
    {
        key: 'region_title',
        label: 'Destination Explorer Heading',
        maxLength: 80,
    },
    {
        key: 'registration_button',
        label: 'Registration Button Label',
        maxLength: 55,
    },
    { key: 'sign_in_button', label: 'Sign-In Button Label', maxLength: 30 },
] as const;

export default function DisplaySettings({
    settings,
    heroPhotoLimit,
}: {
    settings: LandingPageDisplay;
    heroPhotoLimit: number;
}) {
    const form = useForm({
        ...settings.content,
        footer_text: settings.content.footer_text ?? '',
        history_body: settings.content.history_body ?? '',
        logo: null as File | null,
        remove_logo: false,
        header_image: null as File | null,
        remove_header_image: false,
    });
    const [logoPreview, setLogoPreview] = useState<string | null>(null);
    const [headerImagePreview, setHeaderImagePreview] = useState<string | null>(
        null,
    );
    const logoInput = useRef<HTMLInputElement>(null);
    const headerImageInput = useRef<HTMLInputElement>(null);
    const preview = form.data.remove_logo
        ? null
        : (logoPreview ?? settings.logo_url);
    const headerPreview = form.data.remove_header_image
        ? null
        : (headerImagePreview ?? settings.header_image_url);

    useEffect(() => {
        return () => {
            if (logoPreview) URL.revokeObjectURL(logoPreview);
        };
    }, [logoPreview]);

    useEffect(() => {
        return () => {
            if (headerImagePreview) URL.revokeObjectURL(headerImagePreview);
        };
    }, [headerImagePreview]);

    function clearLogoSelection(removeLogo: boolean) {
        if (logoInput.current) logoInput.current.value = '';
        setLogoPreview(null);
        form.setData((data) => ({
            ...data,
            logo: null,
            remove_logo: removeLogo,
        }));
    }

    function clearHeaderImageSelection(removeHeaderImage: boolean) {
        if (headerImageInput.current) headerImageInput.current.value = '';
        setHeaderImagePreview(null);
        form.setData((data) => ({
            ...data,
            header_image: null,
            remove_header_image: removeHeaderImage,
        }));
    }

    return (
        <RegistryPage
            title="Display Setting"
            description="Edit the branding and content visitors see on the public landing page."
        >
            <div className="flex flex-wrap justify-end gap-3">
                <Button variant="outline" asChild>
                    <Link href={enterprisePages()}>
                        Enterprise Page Settings
                    </Link>
                </Button>
                <Button variant="outline" asChild>
                    <a href={home().url} target="_blank" rel="noreferrer">
                        View Landing Page <ArrowUpRight aria-hidden="true" />
                    </a>
                </Button>
            </div>
            <HeroGallerySettings
                photos={settings.hero_gallery}
                limit={heroPhotoLimit}
            />
            <form
                className="space-y-6"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.post(update().url, {
                        forceFormData: true,
                        onSuccess: () => {
                            clearLogoSelection(false);
                            clearHeaderImageSelection(false);
                        },
                    });
                }}
            >
                <ErrorList errors={form.errors} />
                <Panel title="Site Branding">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field
                            id="site-name"
                            label="Site Name"
                            value={form.data.site_name}
                            onChange={(event) =>
                                form.setData('site_name', event.target.value)
                            }
                            maxLength={60}
                            required
                        />
                        <Field
                            id="browser-title"
                            label="Browser Tab Title"
                            value={form.data.browser_title}
                            onChange={(event) =>
                                form.setData(
                                    'browser_title',
                                    event.target.value,
                                )
                            }
                            maxLength={80}
                            required
                        />
                        <div className="flex items-center gap-2 self-center">
                            <Checkbox
                                id="show-header-site-name"
                                checked={form.data.show_header_site_name}
                                onCheckedChange={(checked) =>
                                    form.setData(
                                        'show_header_site_name',
                                        checked === true,
                                    )
                                }
                            />
                            <Label htmlFor="show-header-site-name">
                                Show site name in the header
                            </Label>
                        </div>
                        <SelectField
                            id="header-logo-size"
                            label="Header Logo Size"
                            value={form.data.header_logo_size}
                            onChange={(event) =>
                                form.setData(
                                    'header_logo_size',
                                    event.target.value as HeaderLogoSize,
                                )
                            }
                        >
                            <option value="standard">Standard (36 px)</option>
                            <option value="large">Large (56 px)</option>
                            <option value="extra-large">
                                Extra Large (72 px)
                            </option>
                        </SelectField>
                    </div>
                    <div className="mt-5 grid gap-4 border-t pt-5 sm:grid-cols-2">
                        <div className="space-y-2">
                            <Label htmlFor="site-logo">
                                Logo And Browser Tab Icon
                            </Label>
                            <input
                                ref={logoInput}
                                id="site-logo"
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                aria-describedby="site-logo-help"
                                className="block w-full text-sm file:mr-3 file:rounded-md file:border file:bg-muted file:px-3 file:py-2"
                                onChange={(event) => {
                                    const logo =
                                        event.currentTarget.files?.[0] ?? null;
                                    setLogoPreview(
                                        logo ? URL.createObjectURL(logo) : null,
                                    );
                                    form.setData((data) => ({
                                        ...data,
                                        logo,
                                        remove_logo: false,
                                    }));
                                }}
                            />
                            <p
                                id="site-logo-help"
                                className="text-xs text-muted-foreground"
                            >
                                PNG, JPG, or WebP up to 2 MB and 2,048 × 1,024
                                pixels.
                            </p>
                            {(logoPreview || settings.logo_url) && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                        clearLogoSelection(
                                            !logoPreview &&
                                                !form.data.remove_logo,
                                        )
                                    }
                                >
                                    {logoPreview
                                        ? 'Clear Selection'
                                        : form.data.remove_logo
                                          ? 'Keep Current Logo'
                                          : 'Remove Logo'}
                                </Button>
                            )}
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="header-image">Header Image</Label>
                            <input
                                ref={headerImageInput}
                                id="header-image"
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                aria-describedby="header-image-help"
                                className="block w-full text-sm file:mr-3 file:rounded-md file:border file:bg-muted file:px-3 file:py-2"
                                onChange={(event) => {
                                    const image =
                                        event.currentTarget.files?.[0] ?? null;
                                    setHeaderImagePreview(
                                        image
                                            ? URL.createObjectURL(image)
                                            : null,
                                    );
                                    form.setData((data) => ({
                                        ...data,
                                        header_image: image,
                                        remove_header_image: false,
                                    }));
                                }}
                            />
                            <p
                                id="header-image-help"
                                className="text-xs text-muted-foreground"
                            >
                                Recommended size is 768 × 192 pixels (4:1). Use
                                a landscape PNG, JPG, or WebP up to 2 MB and
                                2,048 × 1,024 pixels.
                            </p>
                            {(headerImagePreview ||
                                settings.header_image_url) && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                        clearHeaderImageSelection(
                                            !headerImagePreview &&
                                                !form.data.remove_header_image,
                                        )
                                    }
                                >
                                    {headerImagePreview
                                        ? 'Clear Selection'
                                        : form.data.remove_header_image
                                          ? 'Keep Header Image'
                                          : 'Remove Header Image'}
                                </Button>
                            )}
                        </div>
                        <div className="self-start rounded-lg border bg-[#faf9f5] p-4 text-teal-950 sm:col-span-2">
                            <p className="mb-2 text-xs font-medium text-stone-600">
                                Header Preview
                            </p>
                            <div className="flex items-center gap-2.5 text-lg font-semibold">
                                <PublicHeaderBrand
                                    siteName={form.data.site_name}
                                    showSiteName={
                                        form.data.show_header_site_name
                                    }
                                    logoUrl={preview}
                                    headerImageUrl={headerPreview}
                                    logoSize={form.data.header_logo_size}
                                />
                            </div>
                        </div>
                    </div>
                </Panel>
                <Panel title="Landing Page">
                    <div className="grid gap-4 sm:grid-cols-2">
                        {landingFields.map(({ key, label, maxLength }) => (
                            <Field
                                key={key}
                                id={key}
                                label={label}
                                value={form.data[key]}
                                onChange={(event) =>
                                    form.setData(key, event.target.value)
                                }
                                maxLength={maxLength}
                                required
                            />
                        ))}
                        <div className="space-y-2 sm:col-span-2">
                            <Label htmlFor="hero-description">
                                Introduction
                            </Label>
                            <Textarea
                                id="hero-description"
                                rows={3}
                                maxLength={400}
                                required
                                value={form.data.hero_description}
                                onChange={(event) =>
                                    form.setData(
                                        'hero_description',
                                        event.target.value,
                                    )
                                }
                            />
                        </div>
                    </div>
                </Panel>
                <Panel title="History">
                    <div className="space-y-4">
                        <Field
                            id="history-title"
                            label="Section Heading"
                            value={form.data.history_title}
                            onChange={(event) =>
                                form.setData(
                                    'history_title',
                                    event.target.value,
                                )
                            }
                            maxLength={100}
                            required
                        />
                        <div className="space-y-2">
                            <Label htmlFor="history-body">History Text</Label>
                            <Textarea
                                id="history-body"
                                rows={8}
                                maxLength={12000}
                                value={form.data.history_body}
                                onChange={(event) =>
                                    form.setData(
                                        'history_body',
                                        event.target.value,
                                    )
                                }
                                aria-describedby="history-help"
                            />
                            <p
                                id="history-help"
                                className="text-sm text-muted-foreground"
                            >
                                Leave the text blank to hide History from the
                                landing page.
                            </p>
                        </div>
                    </div>
                </Panel>
                <Panel title="Registration Guide">
                    <Field
                        id="guide-heading"
                        label="Section Heading"
                        value={form.data.registration_title}
                        onChange={(event) =>
                            form.setData(
                                'registration_title',
                                event.target.value,
                            )
                        }
                        maxLength={100}
                        required
                    />
                    <div className="mt-4 grid gap-4 md:grid-cols-3">
                        {form.data.registration_steps.map((step, index) => (
                            <div
                                key={index}
                                className="space-y-4 rounded-lg border p-4"
                            >
                                <Field
                                    id={`step-title-${index}`}
                                    label={`Step ${index + 1} Heading`}
                                    value={step.title}
                                    maxLength={55}
                                    required
                                    onChange={(event) =>
                                        form.setData(
                                            `registration_steps.${index}.title`,
                                            event.target.value,
                                        )
                                    }
                                />
                                <div className="space-y-2">
                                    <Label
                                        htmlFor={`step-description-${index}`}
                                    >
                                        Instructions
                                    </Label>
                                    <Textarea
                                        id={`step-description-${index}`}
                                        rows={3}
                                        maxLength={240}
                                        required
                                        value={step.description}
                                        onChange={(event) =>
                                            form.setData(
                                                `registration_steps.${index}.description`,
                                                event.target.value,
                                            )
                                        }
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                </Panel>
                <Panel title="Footer">
                    <Field
                        id="footer-text"
                        label="Footer Text"
                        value={form.data.footer_text}
                        onChange={(event) =>
                            form.setData('footer_text', event.target.value)
                        }
                        maxLength={200}
                    />
                </Panel>
                <Button type="submit" disabled={form.processing}>
                    {form.processing ? 'Saving…' : 'Save Display Settings'}
                </Button>
            </form>
        </RegistryPage>
    );
}
