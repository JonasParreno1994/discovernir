export type HeaderLogoSize = 'standard' | 'large' | 'extra-large';

export type LandingPageContent = {
    site_name: string;
    show_header_site_name: boolean;
    header_logo_size: HeaderLogoSize;
    browser_title: string;
    hero_title: string;
    hero_description: string;
    registration_button: string;
    sign_in_button: string;
    region_title: string;
    history_title: string;
    history_body: string | null;
    registration_title: string;
    registration_steps: { title: string; description: string }[];
    footer_text: string | null;
};

export type HeroPhoto = { id: string; url: string };

export type LandingPageDisplay = {
    content: LandingPageContent;
    logo_url: string | null;
    header_image_url: string | null;
    hero_urls: string[];
    hero_gallery: HeroPhoto[];
    banner_url: string | null;
};
