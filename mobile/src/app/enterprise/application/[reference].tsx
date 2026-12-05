import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, View } from 'react-native';

import { EnterpriseApplicationDocuments } from '@/components/enterprise-application-documents';
import type { EnterpriseApplication } from '@/components/enterprise-application-form';
import { EnterpriseApplicationLoader } from '@/components/enterprise-application-loader';
import { TouristButton, TouristError, TouristForm, TouristSection } from '@/components/tourist-form';
import { enterpriseRequest } from '@/lib/enterprise-api';
import { useEnterpriseSession } from '@/lib/enterprise-session';
import { usePalette } from '@/lib/theme';
import { useEnterpriseResource } from '@/lib/use-enterprise-workspace';

type ApplicationEvent = { id: number; action: string; actor: string | null; reason: string | null; checks: string[]; date: string };
type ApplicationDetail = {
    application: EnterpriseApplication;
    history: ApplicationEvent[];
    canOpenWorkspace: boolean;
};

const statusLabels: Record<string, string> = {
    pending: 'Pending Review', corrections_requested: 'Corrections Requested', verified: 'Verified', approved: 'Approved',
    rejected: 'Rejected', suspended: 'Suspended', cancelled: 'Cancelled',
};
const actionLabels: Record<string, string> = {
    submitted: 'Submitted', resubmitted: 'Resubmitted', request_corrections: 'Corrections Requested',
    verify: 'Verified', approve: 'Approved', reject: 'Rejected', suspend: 'Suspended', reinstate: 'Reinstated', cancel: 'Cancelled',
};

function DetailRows({ values }: { values: [string, string | number | null | undefined][] }) {
    const palette = usePalette();
    return values.filter(([, value]) => value != null && value !== '').map(([label, value]) => (
        <View key={label} style={styles.detail}>
            <Text style={{ color: palette.textMuted }}>{label}</Text>
            <Text style={{ color: palette.text }}>{value}</Text>
        </View>
    ));
}

function ApplicationContent({ reference, token }: { reference: string; token: string }) {
    const palette = usePalette();
    const [mapError, setMapError] = useState('');
    const [editing, setEditing] = useState(false);
    const path = `/applications/${encodeURIComponent(reference)}`;
    const { data, error, refresh } = useEnterpriseResource<ApplicationDetail>(path, token);

    if (editing) {
        return <EnterpriseApplicationLoader optionsPath={`${path}/edit`} mode="resubmit" token={token}
            onCancel={() => setEditing(false)} onSubmit={async (body) => {
                await enterpriseRequest(`${path}/resubmit`, { token, method: 'POST', body });
                refresh();
                setEditing(false);
            }} />;
    }

    if (!data) return (
        <TouristForm title="Enterprise Application">
            {error ? <>
                <TouristError message={error} />
                <TouristButton label="Try Again" onPress={refresh} />
            </> : <ActivityIndicator color={palette.brand} accessibilityLabel="Loading application" />}
            <TouristButton label="My Applications" onPress={() => router.dismissTo('/enterprise')} secondary />
        </TouristForm>
    );

    const { application, history, canOpenWorkspace } = data;
    const latitude = Number(application.latitude);
    const longitude = Number(application.longitude);

    return (
        <TouristForm title={application.trade_name} description={`${application.lgu}, ${application.province}`}>
            <TouristError message={mapError} />
            {application.status === 'corrections_requested' && (
                <TouristButton label="Edit and Resubmit" onPress={() => setEditing(true)} />
            )}
            {canOpenWorkspace && application.organization_id && (
                <TouristButton label="Open Enterprise Workspace" onPress={() => router.push({
                    pathname: '/enterprise/workspace', params: { organization: String(application.organization_id) },
                })} />
            )}
            <TouristSection title={statusLabels[application.status] ?? application.status}>
                <DetailRows values={[
                    ['Reference', application.reference], ['Registered business name', application.legal_name],
                    ['Category', application.category], ['Establishment type', application.establishment_type],
                    ['Barangay', application.barangay], ['Address', application.address],
                    ['Business email', application.business_email], ['Business phone', application.business_phone],
                ]} />
                {application.latitude && application.longitude && Number.isFinite(latitude) && Number.isFinite(longitude) ? (
                    <TouristButton label="View Establishment Pin on OpenStreetMap" secondary onPress={() => {
                        const url = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=17/${latitude}/${longitude}`;
                        void Linking.openURL(url).catch(() => setMapError('Could not open the map. Try again.'));
                    }} />
                ) : null}
                {application.is_example && <Text style={{ color: palette.textMuted }}>Fictional example for testing the Hinoba-an workflow.</Text>}
                {application.has_directory_link && <Text style={{ color: palette.textMuted }}>Linked to an existing listing maintained by the LGU.</Text>}
            </TouristSection>
            <TouristSection title="Representative and Documents">
                <DetailRows values={[
                    ['Representative', application.representative_name], ['Position', application.representative_position],
                    ['Contact number', application.representative_phone], ['Email at submission', application.submission_email],
                    ['Business permit number', application.permit_number], ['Issuing LGU', application.permit_number ? application.lgu : null],
                    ['Permit expiry', application.permit_expires_on],
                    ['DOT accreditation number', application.accreditation_number], ['Accreditation expiry', application.accreditation_expires_on],
                ]} />
                <EnterpriseApplicationDocuments application={application} token={token} />
            </TouristSection>
            <TouristSection title="Application History">
                {history.length === 0 && <Text style={{ color: palette.textMuted }}>No updates yet.</Text>}
                {history.map((event) => (
                    <View key={event.id} style={[styles.event, { borderColor: palette.border }]}>
                        <Text style={[styles.eventTitle, { color: palette.text }]}>{actionLabels[event.action] ?? event.action}</Text>
                        <Text style={{ color: palette.textMuted }}>{new Date(event.date).toLocaleDateString('en-PH', { dateStyle: 'medium', timeZone: 'Asia/Manila' })}</Text>
                        {event.actor && <Text style={{ color: palette.textMuted }}>{event.actor}</Text>}
                        {event.reason && <Text style={{ color: palette.text }}>{event.reason}</Text>}
                        {event.checks.length > 0 && <Text style={{ color: palette.textMuted }}>Confirmed checks: {event.checks.join(', ')}</Text>}
                    </View>
                ))}
            </TouristSection>
            <TouristButton label="My Applications" onPress={() => router.dismissTo('/enterprise')} secondary />
        </TouristForm>
    );
}

export default function EnterpriseApplicationScreen() {
    const palette = usePalette();
    const { token, loading } = useEnterpriseSession();
    const { reference } = useLocalSearchParams<{ reference: string }>();
    if (loading) return <TouristForm title="Enterprise Application"><ActivityIndicator color={palette.brand} /></TouristForm>;
    if (!token) return <Redirect href="/enterprise/login" />;
    if (!reference) return <Redirect href="/enterprise" />;
    return <ApplicationContent key={reference} reference={reference} token={token} />;
}

const styles = StyleSheet.create({
    detail: { gap: 3 },
    event: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10, gap: 4 },
    eventTitle: { fontWeight: '700' },
});
