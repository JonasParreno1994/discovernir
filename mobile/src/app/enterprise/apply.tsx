import { Redirect, router } from 'expo-router';
import { ActivityIndicator } from 'react-native';

import type { EnterpriseApplication } from '@/components/enterprise-application-form';
import { EnterpriseApplicationLoader } from '@/components/enterprise-application-loader';
import { TouristForm } from '@/components/tourist-form';
import { enterpriseRequest } from '@/lib/enterprise-api';
import { useEnterpriseSession } from '@/lib/enterprise-session';
import { usePalette } from '@/lib/theme';

export default function EnterpriseApplyScreen() {
    const palette = usePalette();
    const { token, loading } = useEnterpriseSession();
    if (loading) return <TouristForm title="Register an Establishment"><ActivityIndicator color={palette.brand} /></TouristForm>;
    if (!token) return <Redirect href="/enterprise/login" />;

    return (
        <EnterpriseApplicationLoader optionsPath="/applications/create" mode="apply" token={token}
            onCancel={() => router.dismissTo('/enterprise')}
            onSubmit={async (form) => {
                const { application } = await enterpriseRequest<{ application: EnterpriseApplication }>('/applications', { token, method: 'POST', body: form });
                router.replace({ pathname: '/enterprise/application/[reference]', params: { reference: application.reference } });
            }} />
    );
}
