import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { EnterpriseArrivals } from '@/components/enterprise-arrivals';
import { EnterpriseMembers } from '@/components/enterprise-members';
import { EnterpriseOffers } from '@/components/enterprise-offers';
import { EnterprisePageSettings } from '@/components/enterprise-page';
import { EnterpriseFeedback, EnterpriseScreen } from '@/components/enterprise-ui';
import { EnterpriseVisits } from '@/components/enterprise-visits';
import { Button, IconButton } from '@/components/ui';
import { useEnterpriseSession } from '@/lib/enterprise-session';
import type { IconName } from '@/lib/icons';
import { usePalette } from '@/lib/theme';
import { useEnterpriseResource } from '@/lib/use-enterprise-workspace';

type Workspace = {
    organization: { id: number; name: string };
    canManage: boolean;
    canManageMembers: boolean;
    canRecordGuestVisits: boolean;
    date: string;
    checkedIn: number;
    arrivals: { today: number; total: number };
    pendingReservations: number | null;
};

const tools = {
    visits: { label: 'Guest register', icon: 'people-outline' },
    arrivals: { label: 'Tourist Arrival Summary', icon: 'stats-chart-outline' },
    reservations: { label: 'Reservations', icon: 'calendar-outline' },
    rooms: { label: 'Rooms & offers', icon: 'bed-outline' },
    services: { label: 'Services', icon: 'sparkles-outline' },
    page: { label: 'Public profile', icon: 'business-outline' },
    gallery: { label: 'Photo gallery', icon: 'images-outline' },
    catalog: { label: 'Property listings', icon: 'list-outline' },
    members: { label: 'Members', icon: 'person-add-outline' },
} satisfies Record<string, { label: string; icon: IconName }>;

type Tool = keyof typeof tools;
type OpenTool = (tool: Tool, scan?: boolean) => void;
const management: Tool[] = ['reservations', 'rooms', 'services', 'page', 'gallery'];

function availableTools(data: Workspace) {
    const choices: Tool[] = [];
    if (data.canRecordGuestVisits) choices.push('visits', 'arrivals');
    if (data.canManage) choices.push(...management);
    choices.push('catalog');
    if (data.canManageMembers) choices.push('members');
    return choices;
}

function ScanAction({ onPress }: { onPress: () => void }) {
    const palette = usePalette();
    return <Pressable accessibilityRole="button" accessibilityLabel="Scan Tourist"
        accessibilityHint="Opens the camera to scan a tourist travel pass" onPress={onPress}
        style={({ pressed }) => [styles.scan, { backgroundColor: palette.accent }, pressed && styles.pressed]}>
        <View style={styles.scanIcon}><Ionicons name="scan-outline" size={32} color={palette.onAccent} /></View>
        <View style={styles.scanText}>
            <Text style={[styles.scanTitle, { color: palette.onAccent }]}>Scan Tourist</Text>
            <Text style={[styles.scanDescription, { color: palette.onAccent }]}>Scan a travel pass to check in a guest</Text>
        </View>
        <Ionicons name="chevron-forward" size={21} color={palette.onAccent} />
    </Pressable>;
}

function WorkspaceBar({ onOpen }: { onOpen: OpenTool }) {
    const palette = usePalette();
    return <View style={[styles.bar, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <View accessible accessibilityRole="tab" accessibilityLabel="Dashboard" accessibilityState={{ selected: true }} style={styles.tab}>
            <Ionicons name="grid" size={22} color={palette.brand} />
            <Text style={[styles.tabText, { color: palette.brand }]}>Dashboard</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Scan Tourist" onPress={() => onOpen('visits', true)}
            style={({ pressed }) => [styles.tab, pressed && styles.pressed]}>
            <View style={[styles.barScan, { backgroundColor: palette.accent }]}><Ionicons name="scan-outline" size={23} color={palette.onAccent} /></View>
            <Text style={[styles.tabText, { color: palette.text }]}>Scan Tourist</Text>
        </Pressable>
        <Pressable accessibilityRole="tab" accessibilityLabel="Guest register" onPress={() => onOpen('visits')}
            style={({ pressed }) => [styles.tab, pressed && styles.pressed]}>
            <Ionicons name="people-outline" size={24} color={palette.textMuted} />
            <Text style={[styles.tabText, { color: palette.textMuted }]}>Guests</Text>
        </Pressable>
    </View>;
}

function Dashboard({ data, choices, onOpen }: { data: Workspace; choices: Tool[]; onOpen: OpenTool }) {
    const palette = usePalette();
    const metrics: { label: string; value: number; icon: IconName; open: Tool }[] = [];
    if (data.canRecordGuestVisits) metrics.push(
        { label: 'Arrivals today', value: data.arrivals.today, icon: 'log-in-outline', open: 'arrivals' },
        { label: 'Checked in', value: data.checkedIn, icon: 'people-outline', open: 'visits' },
        { label: 'All arrivals', value: data.arrivals.total, icon: 'stats-chart-outline', open: 'arrivals' },
    );
    if (data.canManage && data.pendingReservations !== null) metrics.push(
        { label: 'Pending requests', value: data.pendingReservations, icon: 'calendar-outline', open: 'reservations' },
    );

    return <>
        <View style={styles.intro}>
            <Text style={[styles.date, { color: palette.textMuted }]}>{data.date}</Text>
            <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>{data.organization.name}</Text>
        </View>
        {data.canRecordGuestVisits && <ScanAction onPress={() => onOpen('visits', true)} />}
        {metrics.length > 0 && <View style={styles.group}>
            <Text accessibilityRole="header" style={[styles.heading, { color: palette.text }]}>Activity</Text>
            <View style={styles.grid}>
                {metrics.map((metric) => <Pressable key={metric.label} accessibilityRole="button"
                    accessibilityLabel={`${metric.label}, ${metric.value}`} onPress={() => onOpen(metric.open)}
                    style={({ pressed }) => [styles.tile, styles.metric, { backgroundColor: palette.surface, borderColor: palette.border }, pressed && styles.pressed]}>
                    <Ionicons name={metric.icon} size={20} color={palette.brand} />
                    <Text style={[styles.count, { color: palette.text }]}>{metric.value.toLocaleString()}</Text>
                    <Text style={[styles.tileLabel, { color: palette.textMuted }]}>{metric.label}</Text>
                </Pressable>)}
            </View>
        </View>}
        <View style={styles.group}>
            <Text accessibilityRole="header" style={[styles.heading, { color: palette.text }]}>Workspace tools</Text>
            <View style={styles.grid}>
                {choices.map((tool) => <Pressable accessibilityRole="button" key={tool} onPress={() => onOpen(tool)}
                    style={({ pressed }) => [styles.tile, styles.shortcut, { backgroundColor: palette.surface, borderColor: palette.border }, pressed && styles.pressed]}>
                    <View style={[styles.toolIcon, { backgroundColor: palette.chip }]}><Ionicons name={tools[tool].icon} size={21} color={palette.brand} /></View>
                    <Text style={[styles.toolLabel, { color: palette.text }]}>{tools[tool].label}</Text>
                </Pressable>)}
            </View>
        </View>
    </>;
}

function AuthorizedWorkspace({ token, organization, section, scan }: { token: string; organization?: number; section?: string; scan: boolean }) {
    const result = useEnterpriseResource<Workspace>('/workspace', token, organization);
    const router = useRouter();
    const data = result.data;
    if (!data) return <EnterpriseScreen>
        <EnterpriseFeedback busy={result.loading} error={result.error} />
        {result.error && <Button label="Try again" onPress={result.refresh} />}
    </EnterpriseScreen>;

    const workspace = data.organization.id;
    const choices = availableTools(data);
    const selected = choices.find((tool) => tool === section);

    function open(tool: Tool, scanNow = false) {
        if (!choices.includes(tool)) return;
        if (tool === 'catalog') {
            router.push({ pathname: '/enterprise/catalog', params: { organization: String(workspace) } });
        } else {
            router.push({ pathname: '/enterprise/workspace', params: {
                organization: String(workspace), section: tool, ...(scanNow ? { scan: '1' } : {}),
            } });
        }
    }

    return <EnterpriseScreen footer={!selected && data.canRecordGuestVisits ? <WorkspaceBar onOpen={open} /> : undefined}>
        <Stack.Screen options={{ title: selected ? tools[selected].label : 'Enterprise dashboard', headerRight: !selected
            ? () => <View style={styles.headerActions}>
                <IconButton icon="refresh-outline" label="Refresh dashboard" onPress={result.refresh} size={22} />
                <IconButton icon="person-circle-outline" label="Enterprise account" onPress={() => router.dismissTo('/enterprise')} size={23} />
            </View> : undefined }} />
        {!selected && <Dashboard data={data} choices={choices} onOpen={open} />}
        {selected === 'visits' && <EnterpriseVisits token={token} workspace={workspace} scanOnOpen={scan} />}
        {selected === 'arrivals' && <EnterpriseArrivals token={token} workspace={workspace} />}
        {selected === 'members' && <EnterpriseMembers token={token} workspace={workspace} />}
        {(selected === 'rooms' || selected === 'services' || selected === 'reservations') && <EnterpriseOffers key={selected} token={token} workspace={workspace} section={selected} />}
        {(selected === 'page' || selected === 'gallery') && <EnterprisePageSettings key={selected} token={token} workspace={workspace} gallery={selected === 'gallery'} />}
    </EnterpriseScreen>;
}

export default function EnterpriseWorkspace() {
    const { token, loading } = useEnterpriseSession();
    const { organization: id, section, scan } = useLocalSearchParams<{ organization?: string; section?: string; scan?: string }>();
    const organization = Number(id);
    if (loading) return <EnterpriseScreen><EnterpriseFeedback busy /></EnterpriseScreen>;
    if (!token) return <Redirect href="/enterprise/login" />;
    return <AuthorizedWorkspace token={token} section={section} scan={scan === '1'}
        organization={Number.isSafeInteger(organization) && organization > 0 ? organization : undefined} />;
}

const styles = StyleSheet.create({
    headerActions: { flexDirection: 'row', alignItems: 'center' },
    intro: { gap: 5, paddingTop: 3, paddingBottom: 2 },
    date: { fontSize: 13, fontWeight: '600' },
    title: { fontSize: 27, fontWeight: '800', letterSpacing: -0.65 },
    scan: { minHeight: 98, borderRadius: 22, padding: 16, gap: 12, flexDirection: 'row', alignItems: 'center' },
    scanIcon: { width: 54, height: 54, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.19)', alignItems: 'center', justifyContent: 'center' },
    scanText: { flex: 1, gap: 3 },
    scanTitle: { fontSize: 21, fontWeight: '800' },
    scanDescription: { fontSize: 13, lineHeight: 18 },
    pressed: { opacity: 0.73 },
    group: { gap: 9, paddingTop: 3 },
    heading: { fontSize: 18, fontWeight: '800', letterSpacing: -0.25 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
    tile: { width: '49%', padding: 12, borderRadius: 15, borderWidth: 1, gap: 5 },
    metric: { minHeight: 93 },
    count: { fontSize: 24, fontWeight: '800', fontVariant: ['tabular-nums'] },
    tileLabel: { fontSize: 12, fontWeight: '600' },
    shortcut: { minHeight: 82, justifyContent: 'center', gap: 6 },
    toolIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    toolLabel: { fontSize: 14, fontWeight: '700' },
    bar: { borderTopWidth: StyleSheet.hairlineWidth, minHeight: 65, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
    tab: { flex: 1, maxWidth: 240, minHeight: 59, alignItems: 'center', justifyContent: 'center', gap: 3 },
    tabText: { fontSize: 11, fontWeight: '700' },
    barScan: { height: 34, width: 49, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
