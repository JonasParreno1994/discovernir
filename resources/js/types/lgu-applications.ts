export type ApplicationGeography = {
    provinces: { id: number; name: string }[];
    lgus: {
        id: number;
        province_id: number;
        name: string;
        psgc_code: string;
    }[];
};
export type LguApplication = {
    id: number;
    lgu: string;
    lgu_code: string;
    zip_code: string | null;
    province: string;
    independent: boolean;
    status: 'pending' | 'approved' | 'rejected';
    submitted_at: string;
    designation: string | null;
    office_phone: string | null;
    statement: string | null;
    submission_email: string;
    reviewed_at: string | null;
    review_reason: string | null;
    reviewer: string | null;
};
