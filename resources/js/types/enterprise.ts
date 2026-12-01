export type ApplicationSummary = {
    reference: string;
    trade_name: string;
    establishment_type: string;
    status: string;
    lgu: string;
    province: string;
    created_at: string;
    is_example: boolean;
};

export type Application = ApplicationSummary & {
    version: number;
    legal_name: string;
    address: string;
    lgu_id: number;
    latitude: string | null;
    longitude: string | null;
    barangay_id: number;
    barangay: string;
    category_id: number;
    category: string;
    business_email: string | null;
    business_phone: string | null;
    representative_name: string;
    representative_position: string;
    representative_phone: string;
    submission_email: string;
    permit_number: string | null;
    permit_expires_on: string | null;
    has_permit: boolean;
    has_authorization: boolean;
    has_directory_link: boolean;
    accreditation_number: string | null;
    accreditation_expires_on: string | null;
};

const statuses: Record<string, string> = {
    pending: 'Pending Review',
    corrections_requested: 'Corrections Requested',
    verified: 'Verified',
    approved: 'Approved',
    rejected: 'Rejected',
    suspended: 'Suspended',
    cancelled: 'Cancelled',
};

export const statusLabel = (status: string) => statuses[status] ?? status;
