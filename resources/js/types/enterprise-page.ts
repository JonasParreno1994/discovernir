export type EnterpriseService = {
    name: string;
    description?: string | null;
    price?: string | number | null;
};

export type EnterprisePageContent = {
    heading?: string | null;
    tagline?: string | null;
    about?: string | null;
    footer?: string | null;
    email?: string | null;
    phone?: string | null;
    website?: string | null;
    show_gallery?: boolean;
    services?: EnterpriseService[];
};

export type EnterprisePagePhoto = {
    reference: string;
    alt_text: string;
    url: string;
};
