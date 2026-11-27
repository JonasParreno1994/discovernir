export type MembershipChoice = {
    id: number;
    organization_id: number;
    name: string;
    type: string;
    role: string;
};
export type Tenancy = {
    active: MembershipChoice | null;
    choices: MembershipChoice[];
    catalogKind: 'attraction' | 'enterprise' | null;
    canManageEnterpriseDirectory: boolean;
    canReviewCatalog: boolean;
    canManageArrivals: boolean;
    canReviewArrivals: boolean;
    canViewArrivalAggregates: boolean;
    canManagePlatform: boolean;
    canManageMembers: boolean;
    canManageLguMemberships: boolean;
    canProvisionProvincialOffices: boolean;
};
export type Organization = {
    id: number;
    name: string;
    type: string;
    lgu_id: number | null;
    region_id: number | null;
    province_id: number | null;
    verification_status: string;
    is_active: boolean;
    contact_email: string | null;
    contact_phone: string | null;
    description: string | null;
    lgu?: { name: string };
    province?: { name: string };
    region?: { name: string };
};
export type Membership = {
    id: number;
    user_id: number;
    role: string;
    status: string;
    user: { id: number; name: string; email: string };
};
export type Paginated<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    total: number;
    prev_page_url: string | null;
    next_page_url: string | null;
};
