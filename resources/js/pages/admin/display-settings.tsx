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
import type {
    FooterLabels,
    HeaderLogoSize,
    LandingPageDisplay,
} from '@/types/landing-page';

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

const footerFields = {
    explore: 'Explore Heading',
    destinations: 'Destinations Link',
    map: 'Interactive Map Link',
    address: 'Explore by Address Link',
    tourists: 'Tourists Heading',
    tourist_register: 'Tourist Registration Link',
    tourist_login: 'Tourist Sign In Link',
    lgu: 'LGU Offices Heading',
    lgu_register: 'LGU Registration Link',
    lgu_login: 'LGU Sign In Link',
    enterprises: 'Enterprises Heading',
    enterprise_register: 'Enterprise Registration Link',
    enterprise_login: 'Enterprise Sign In Link',
    account: 'Account Heading',
    tourist_account: 'Tourist Account Link',
    dashboard: 'Dashboard Link',
} satisfies Record<keyof FooterLabels, string>;

export default function DisplaySettings({
    settings,
    heroPhotoLimit,
}: {
    settings: LandingPageDisplay;
    heroPhotoLimit: number;
}) {
    const form = useForm({
        ...settings.content,
        footer_name: settings.content.footer_name ?? '',
        footer_text: settings.content.footer_text ?? '',
        history_body: settings.content.history_body ?? '',
        logo: null as File | null,
        remove_logo: false,
        footer_logo: null as File | null,
        remove_footer_logo: false,
        header_image: null as File | null,
        remove_header_image: false,
        social_image: null as File | null,
        remove_social_image: false,
    });
    const [logoPreview, setLogoPreview] = useState<string | null>(null);
    const [headerImagePreview, setHeaderImagePreview] = useState<string | null>(
        null,
    );
    const logoInput = useRef<HTMLInputElement>(null);
    const footerLogoInput = useRef<HTMLInputElement>(null);
    const [footerLogoPreview, setFooterLogoPreview] = useState<string | null>(
        null,
    );
    const headerImageInput = useRef<HTMLInputElement>(null);
    const socialImageInput = useRef<HTMLInputElement>(null);
    const [socialImagePreview, setSocialImagePreview] = useState<string | null>(
        null,
    );
    const preview = form.data.remove_logo
        ? null
        : (logoPreview ?? settings.logo_url);
    const footerLogo =
        (form.data.remove_footer_logo
            ? null
            : (footerLogoPreview ?? settings.footer_logo_url)) ?? preview;
    const headerPreview = form.data.remove_header_image
        ? null
        : (headerImagePreview ?? settings.header_image_url);
    const sharePreview =
        (form.data.remove_social_image
            ? null
            : (socialImagePreview ?? settings.social_image_url)) ??
        settings.hero_urls[0] ??
        preview;

    useEffect(() => {
        return () => {
            if (socialImagePreview) URL.revokeObjectURL(socialImagePreview);
        };
    }, [socialImagePreview]);

    function clearSocialImage(remove: boolean) {
        if (socialImageInput.current) socialImageInput.current.value = '';
        setSocialImagePreview(null);
        form.setData((data) => ({
            ...data,
            social_image: null,
            remove_social_image: remove,
        }));
    }

    useEffect(() => {
        return () => {
            if (logoPreview) URL.revokeObjectURL(logoPreview);
        };
    }, [logoPreview]);

    useEffect(() => {
        return () => {
            if (footerLogoPreview) URL.revokeObjectURL(footerLogoPreview);
        };
    }, [footerLogoPreview]);

    function clearFooterLogo(remove: boolean) {
        if (footerLogoInput.current) footerLogoInput.current.value = '';
        setFooterLogoPreview(null);
        form.setData((data) => ({
            ...data,
            footer_logo: null,
            remove_footer_logo: remove,
        }));
    }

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
                    <a href="#footer-settings">Footer Settings</a>
                </Button>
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
                            clearFooterLogo(false);
                            clearHeaderImageSelection(false);
                            clearSocialImage(false);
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
                        <div className="self-start rounded-lg border bg-white p-4 text-brand-950 sm:col-span-2">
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
                <Panel title="Social Sharing">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                            <Label htmlFor="social-image">
                                Social Share Image
                            </Label>
                            <input
                                ref={socialImageInput}
                                id="social-image"
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                aria-describedby="social-image-help"
                                className="block w-full text-sm file:mr-3 file:rounded-md file:border file:bg-muted file:px-3 file:py-2"
                                onChange={(event) => {
                                    const image =
                                        event.currentTarget.files?.[0] ?? null;
                                    setSocialImagePreview(
                                        image
                                            ? URL.createObjectURL(image)
                                            : null,
                                    );
                                    form.setData((data) => ({
                                        ...data,
                                        social_image: image,
                                        remove_social_image: false,
                                    }));
                                }}
                            />
                            <p
                                id="social-image-help"
                                className="text-sm text-muted-foreground"
                            >
                                For homepage links shared on social media. Use a
                                landscape PNG, JPG, or WebP up to 4 MB.
                                Recommended size is 1,200 × 630 pixels. The
                                first hero photo serves as the default when
                                available.
                            </p>
                            {(socialImagePreview ||
                                settings.social_image_url) && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                        clearSocialImage(
                                            !socialImagePreview &&
                                                !form.data.remove_social_image,
                                        )
                                    }
                                >
                                    {socialImagePreview
                                        ? 'Clear Selection'
                                        : form.data.remove_social_image
                                          ? 'Keep Social Share Image'
                                          : 'Remove Social Share Image'}
                                </Button>
                            )}
                        </div>
                        <div className="self-start overflow-hidden rounded-lg border">
                            {sharePreview && (
                                <img
                                    src={sharePreview}
                                    alt=""
                                    className="aspect-[1200/630] w-full object-cover"
                                />
                            )}
                            <div className="space-y-1 p-3">
                                <p className="text-xs text-muted-foreground">
                                    Link Preview
                                </p>
                                <p className="text-sm font-semibold">
                                    {form.data.browser_title}
                                </p>
                                <p className="text-sm text-muted-foreground">
                                    {form.data.hero_description}
                                </p>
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
                <div id="footer-settings" className="scroll-mt-6">
                    <Panel title="Footer Settings">
                        <div className="mb-4 space-y-2">
                            <Label htmlFor="footer-logo">Footer Logo</Label>
                            {footerLogo && (
                                <div className="rounded-lg bg-brand-900 p-3">
                                    <img
                                        src={footerLogo}
                                        alt="Footer logo preview"
                                        className="h-10 max-w-full object-contain"
                                    />
                                </div>
                            )}
                            <input
                                ref={footerLogoInput}
                                id="footer-logo"
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                aria-describedby="footer-logo-help"
                                className="block max-w-full text-sm"
                                onChange={(event) => {
                                    const file =
                                        event.target.files?.[0] ?? null;
                                    setFooterLogoPreview(
                                        file ? URL.createObjectURL(file) : null,
                                    );
                                    form.setData((data) => ({
                                        ...data,
                                        footer_logo: file,
                                        remove_footer_logo: false,
                                    }));
                                }}
                            />
                            <p
                                id="footer-logo-help"
                                className="text-sm text-muted-foreground"
                            >
                                PNG, JPG or WebP, up to 2 MB. The footer uses
                                the site logo when no custom logo is set.
                            </p>
                            {(footerLogoPreview ||
                                settings.footer_logo_url) && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                        clearFooterLogo(
                                            !footerLogoPreview &&
                                                !form.data.remove_footer_logo,
                                        )
                                    }
                                >
                                    {footerLogoPreview
                                        ? 'Clear Selected Logo'
                                        : form.data.remove_footer_logo
                                          ? 'Undo Removal'
                                          : 'Remove Custom Footer Logo'}
                                </Button>
                            )}
                        </div>
                        <Field
                            id="footer-name"
                            label="Footer Name"
                            placeholder={form.data.site_name}
                            value={form.data.footer_name}
                            error={form.errors.footer_name}
                            onChange={(event) =>
                                form.setData('footer_name', event.target.value)
                            }
                            maxLength={60}
                        />
                        <div className="my-4 space-y-2">
                            <Label htmlFor="footer-text">
                                Footer Description
                            </Label>
                            <Textarea
                                id="footer-text"
                                rows={3}
                                value={form.data.footer_text}
                                onChange={(event) =>
                                    form.setData(
                                        'footer_text',
                                        event.target.value,
                                    )
                                }
                                maxLength={200}
                            />
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {(
                                Object.keys(
                                    footerFields,
                                ) as (keyof FooterLabels)[]
                            ).map((key) => (
                                <Field
                                    key={key}
                                    id={`footer-${key}`}
                                    label={footerFields[key]}
                                    value={form.data.footer_labels[key]}
                                    error={form.errors[`footer_labels.${key}`]}
                                    onChange={(event) =>
                                        form.setData(
                                            `footer_labels.${key}`,
                                            event.target.value,
                                        )
                                    }
                                    maxLength={60}
                                    required
                                />
                            ))}
                        </div>
                    </Panel>
                </div>
                <Button type="submit" disabled={form.processing}>
                    {form.processing ? 'Saving…' : 'Save Display Settings'}
                </Button>
            </form>
        </RegistryPage>
    );
}
