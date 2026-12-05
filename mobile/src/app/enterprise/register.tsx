import { Redirect, router } from 'expo-router';
import { ActivityIndicator } from 'react-native';

import { EnterpriseApplicationLoader } from '@/components/enterprise-application-loader';
import { TouristForm } from '@/components/tourist-form';
import { useEnterpriseSession } from '@/lib/enterprise-session';
import { usePalette } from '@/lib/theme';

export default function EnterpriseRegisterScreen() {
    const palette = usePalette();
    const { token, loading, register } = useEnterpriseSession();
    if (token) return <Redirect href="/enterprise" />;

    return loading ? (
        <TouristForm title="Register a Tourism Enterprise">
            <ActivityIndicator accessibilityLabel="Checking your session" color={palette.brand} />
        </TouristForm>
    ) : (
        <EnterpriseApplicationLoader optionsPath="/registration" mode="register" onSubmit={register}
            onCancel={() => router.replace('/enterprise/login')} />
    );
}
