import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { EnterpriseCard, EnterpriseCopy, EnterpriseFeedback, EnterprisePager, EnterpriseScreen, type Page, statusLabel } from '@/components/enterprise-ui';
import { Button, RingAvatar } from '@/components/ui';
import type { EnterpriseWorkspaceChoice } from '@/lib/enterprise-api';
import { useEnterpriseSession } from '@/lib/enterprise-session';
import { usePalette } from '@/lib/theme';
import { useEnterpriseAction, useEnterpriseResource } from '@/lib/use-enterprise-workspace';

type Application = {
    reference: string;
    trade_name: string;
    establishment_type: string;
    status: string;
    lgu: string;
    province: string;
    organization_id?: number | null;
};

type EnterpriseOverview = {
    user: { name: string; email: string; email_verified: boolean };
    canRegister: boolean;
    applications: Page<Application>;
    workspaces: EnterpriseWorkspaceChoice[];
};

function Applications({ token }: { token: string }) {
    const router = useRouter();
    const { signOut } = useEnterpriseSession();
    const [page, setPage] = useState(1);
    const [signingOut, setSigningOut] = useState(false);
    const [signOutError, setSignOutError] = useState<string>();
    const result = useEnterpriseResource<EnterpriseOverview>(`/applications?page=${page}`, token);
    const verification = useEnterpriseAction(token);
    const data = result.data;

    async function leave() {
        setSigningOut(true);
        setSignOutError(undefined);
        try {
            await signOut();
            router.dismissTo('/' as Href);
        } catch (error) {
            setSignOutError(error instanceof Error ? error.message : 'Could not sign out.');
        } finally {
            setSigningOut(false);
        }
    }

    return (
        <EnterpriseScreen>
            <EnterpriseFeedback busy={result.loading} error={result.error} />
            {result.error && <Button label="Try again" onPress={result.refresh} />}
            {data && <>
                <EnterpriseCard title={data.user.name}>
                    <EnterpriseCopy>{data.user.email}</EnterpriseCopy>
                    {!data.user.email_verified && <>
                        <EnterpriseCopy>Verify your email before opening an approved workspace.</EnterpriseCopy>
                        <Button label="Send verification email" disabled={verification.pending}
                            onPress={() => void verification.run('/verification-notification', { method: 'POST' }, 'Verification email sent.')} />
                        <EnterpriseFeedback error={verification.error} success={verification.success} />
                    </>}
                    <Button label="Refresh account" icon="refresh-outline" variant="secondary" onPress={result.refresh} />
                </EnterpriseCard>
                {data.workspaces.length > 0 && <EnterpriseCard title="Your workspaces">
                    {data.workspaces.map((workspace) => (
                        <Button key={workspace.id} label={workspace.name} icon="business-outline" variant="secondary" onPress={() => router.push({
                            pathname: '/enterprise/workspace', params: { organization: String(workspace.id) },
                        })} />
                    ))}
                </EnterpriseCard>}
                <EnterpriseCard title="Establishment applications">
                    {!data.applications.data.length && <EnterpriseCopy>No applications yet.</EnterpriseCopy>}
                    {data.applications.data.map((application) => (
                        <View key={application.reference} style={styles.record}>
                            <Button label={application.trade_name} variant="secondary" onPress={() => router.push({
                                pathname: '/enterprise/application/[reference]', params: { reference: application.reference },
                            })} />
                            <EnterpriseCopy>{statusLabel(application.status)} · {application.lgu}, {application.province}</EnterpriseCopy>
                        </View>
                    ))}
                    {data.canRegister && <Button label="Register an establishment" icon="add-outline" onPress={() => router.push('/enterprise/apply')} />}
                    <EnterprisePager page={data.applications} onChange={setPage} />
                </EnterpriseCard>
            </>}
            <Button label={signingOut ? 'Signing out…' : 'Sign out'} icon="log-out-outline" variant="secondary" disabled={signingOut}
                onPress={() => void leave()} />
            <EnterpriseFeedback error={signOutError} />
        </EnterpriseScreen>
    );
}

export default function EnterpriseScreenRoute() {
    const palette = usePalette();
    const router = useRouter();
    const { token, loading } = useEnterpriseSession();
    if (loading) return <EnterpriseScreen><EnterpriseFeedback busy /></EnterpriseScreen>;
    if (token) return <Applications key={token} token={token} />;

    return (
        <EnterpriseScreen>
            <View style={styles.intro}>
                <RingAvatar size={82} icon="business-outline" />
                <Text accessibilityRole="header" style={[styles.heading, { color: palette.text }]}>Tourism Enterprise</Text>
                <EnterpriseCopy>Register your establishment for LGU review. After approval, manage your public page, rooms and reservations, and record guest visits.</EnterpriseCopy>
            </View>
            <Button label="Sign in" onPress={() => router.push('/enterprise/login')} />
            <Button label="Register an enterprise" variant="secondary" onPress={() => router.push('/enterprise/register')} />
        </EnterpriseScreen>
    );
}

const styles = StyleSheet.create({
    intro: { alignItems: 'flex-start', gap: 12, paddingVertical: 12 },
    heading: { fontSize: 27, fontWeight: '800' },
    record: { gap: 4 },
});
