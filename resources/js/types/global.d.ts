import type { Tenancy } from '@/types/tenancy';
import type { Auth } from '@/types/auth';

declare module 'react' {
    interface InputHTMLAttributes<T> {
        passwordrules?: string;
    }
}

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        sharedPageProps: {
            name: string;
            auth: Auth;
            sidebarOpen: boolean;
            tenancy: Tenancy;
            flash: { success?: string; error?: string };
            options: {
                accountStatuses: string[];
                accountReasons: string[];
                membershipStatuses: string[];
                verificationStatuses: string[];
                operatingStatuses: string[];
                locationAccuracies: string[];
            };
            [key: string]: unknown;
        };
    }
}
