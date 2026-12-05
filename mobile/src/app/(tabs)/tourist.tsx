import Ionicons from '@expo/vector-icons/Ionicons';
import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { TouristPreferencesPanel } from '@/components/tourist-account-preferences';
import { TouristPreferenceSetup } from '@/components/tourist-preference-setup';
import { TouristOrigin, TouristTrips } from '@/components/tourist-account-profile';
import { TouristReservationsPanel } from '@/components/tourist-account-reservations';
import { AccountFeedback } from '@/components/tourist-account-ui';
import {
    Button, IconButton, RingAvatar, ScreenHeader, Sheet, SheetRow, UnderlineTabs,
} from '@/components/ui';
import { apiBaseUrl } from '@/lib/api';
import { initials, type IconName } from '@/lib/icons';
import { usePalette } from '@/lib/theme';
import { describeOrigin } from '@/lib/tourist-format';
import { useTouristSession } from '@/lib/tourist-session';
import { useTouristAccount } from '@/lib/use-tourist-account';

const sections: { id: Section; label: string; icon: IconName }[] = [
    { id: 'preferences', label: 'Recommended for You', icon: 'sparkles-outline' },
    { id: 'trips', label: 'Trips', icon: 'airplane-outline' },
    { id: 'reservations', label: 'Reservations', icon: 'calendar-outline' },
    { id: 'details', label: 'Place of origin', icon: 'person-outline' },
];

type Section = 'trips' | 'preferences' | 'reservations' | 'details';

function sectionFor(tab?: string): Section | undefined {
    if (tab === 'pass') return 'details';
    return sections.find((item) => item.id === tab)?.id;
}

export default function ProfileScreen() {
    const palette = usePalette();
    const router = useRouter();
    const { token, user, loading, signOut } = useTouristSession();
    const [menuOpen, setMenuOpen] = useState(false);
    const [signingOut, setSigningOut] = useState(false);
    const [signOutError, setSignOutError] = useState<string | null>(null);

    async function signOutToHome() {
        setSigningOut(true);
        setSignOutError(null);
        try {
            await signOut();
            setMenuOpen(false);
            // The generated route types list the home tab as /index, but / is its real address.
            router.navigate('/' as Href);
        } catch (error) {
            setSignOutError(error instanceof Error ? error.message : 'Could not sign out. Try again.');
        } finally {
            setSigningOut(false);
        }
    }

    function closeMenuAnd(action: () => void) {
        setMenuOpen(false);
        action();
    }

    return (
        <View style={[styles.screen, { backgroundColor: palette.surface }]}>
            <ScreenHeader title={token ? user?.name ?? 'Profile' : 'Profile'} actions={token ? (
                <IconButton icon="menu-outline" label="Account menu" onPress={() => setMenuOpen(true)} size={28} />
            ) : undefined} />

            {loading ? (
                <ActivityIndicator accessibilityLabel="Loading tourist session" color={palette.brand} style={styles.loader} />
            ) : token ? (
                <ProfileView key={token} token={token} />
            ) : (
                <ScrollView contentContainerStyle={styles.signedOut}>
                    <RingAvatar size={104} icon="person" ring="gradient" />
                    <Text accessibilityRole="header" style={[styles.signedOutTitle, { color: palette.text }]}>
                        Your travel profile
                    </Text>
                    <Text style={[styles.signedOutText, { color: palette.textMuted }]}>
                        Sign in to see your travel pass, trips, suggestions, and reservation requests.
                    </Text>
                    <Button label="Sign in" onPress={() => router.push('/tourist/login')} style={styles.wide} />
                    <Button label="Create a tourist account" variant="secondary" onPress={() => router.push('/tourist/register')}
                        style={styles.wide} />
                    <Button label="Tourism Enterprise" icon="business-outline" variant="secondary"
                        onPress={() => router.push('/enterprise')} style={styles.wide} />
                </ScrollView>
            )}

            {token && (
                <Sheet visible={menuOpen} onClose={() => setMenuOpen(false)}>
                    <SheetRow icon="business-outline" label="Tourism Enterprise"
                        onPress={() => closeMenuAnd(() => router.push('/enterprise'))} />
                    <SheetRow icon="qr-code-outline" label="Travel pass" onPress={() => closeMenuAnd(() => router.navigate('/pass'))} />
                    <SheetRow icon="bed-outline" label="Find stays and services" onPress={() => closeMenuAnd(() => router.navigate({
                        pathname: '/explore', params: { kind: 'enterprise', category: '' },
                    }))} />
                    {apiBaseUrl ? (
                        <SheetRow icon="globe-outline" label="Open the Discover NIR website"
                            onPress={() => closeMenuAnd(() => void Linking.openURL(apiBaseUrl ?? '').catch(() => undefined))} />
                    ) : null}
                    <View style={[styles.menuDivider, { backgroundColor: palette.border }]} />
                    <SheetRow icon="log-out-outline" label={signingOut ? 'Signing out…' : 'Sign out'} danger disabled={signingOut}
                        onPress={() => void signOutToHome()} />
                    <View style={styles.menuFeedback}><AccountFeedback error={signOutError} /></View>
                </Sheet>
            )}
        </View>
    );
}

function ProfileView({ token }: { token: string }) {
    const palette = usePalette();
    const router = useRouter();
    const { tab } = useLocalSearchParams<{ tab?: string }>();
    const [section, setSection] = useState<Section>(sectionFor(tab) ?? 'preferences');
    const [requestedTab, setRequestedTab] = useState(tab);
    const { account, error, refreshing, refresh } = useTouristAccount(token);

    // Links such as "View My Reservations" open a specific section, even when the tab is already open.
    if (tab !== requestedTab) {
        setRequestedTab(tab);
        const requested = sectionFor(tab);
        if (requested) setSection(requested);
    }

    // Clear the request once applied, so the same link works again later.
    useEffect(() => {
        if (tab) router.setParams({ tab: '' });
    }, [router, tab]);

    if (!account) {
        return (
            <View style={styles.centered}>
                {error ? (
                    <>
                        <AccountFeedback error={error} />
                        <Button label="Try again" onPress={() => void refresh()} />
                    </>
                ) : <ActivityIndicator accessibilityLabel="Loading tourist account" color={palette.brand} />}
            </View>
        );
    }

    if (account.requiresTravelPreferences) {
        return <TouristPreferenceSetup account={account} token={token} refresh={refresh}
            onComplete={() => setSection('preferences')} />;
    }

    const { user, preferences } = account;
    const origin = describeOrigin(account);
    const trips = account.trips.length + (account.registrationTrip ? 1 : 0);
    const interests = (preferences?.activities.length ?? 0) + (preferences?.categories.length ?? 0);

    return (
        <ScrollView
            style={{ backgroundColor: palette.background }}
            keyboardShouldPersistTaps="handled"
            stickyHeaderIndices={[1]}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()}
                colors={[palette.brand]} tintColor={palette.brand} />}
        >
            <View style={[styles.profile, { backgroundColor: palette.surface }]}>
                <View style={styles.profileTop}>
                    <RingAvatar size={88} text={initials(user.name)} ring="gradient" />
                    <View style={styles.stats}>
                        <Stat value={trips} label={trips === 1 ? 'Trip' : 'Trips'} />
                        <Stat value={account.companionNames.length} label="Companions" />
                        <Stat value={interests} label="Interests" />
                    </View>
                </View>
                <View style={styles.identity}>
                    <View style={styles.nameRow}>
                        <Text style={[styles.name, { color: palette.text }]}>{user.name}</Text>
                        {user.email_verified && (
                            <Ionicons name="checkmark-circle" size={17} color={palette.brand} accessibilityLabel="Verified email" />
                        )}
                    </View>
                    <Text style={[styles.detail, { color: palette.textMuted }]}>{user.email}</Text>
                    {origin && (
                        <View style={styles.originRow}>
                            <Ionicons name="location-outline" size={15} color={palette.textMuted} />
                            <Text style={[styles.detail, { color: palette.text }]}>From {origin}</Text>
                        </View>
                    )}
                </View>
                <View style={styles.actions}>
                    <Button label="Travel pass" icon="qr-code-outline" variant="secondary" style={styles.flex}
                        onPress={() => router.navigate('/pass')} />
                    <Button label="Find stays" icon="bed-outline" variant="secondary" style={styles.flex}
                        onPress={() => router.navigate({ pathname: '/explore', params: { kind: 'enterprise', category: '' } })} />
                </View>
                {!user.email_verified && (
                    <View style={[styles.verify, { backgroundColor: palette.chip }]}>
                        <Ionicons name="mail-unread-outline" size={22} color={palette.brand} />
                        <Text style={[styles.verifyText, { color: palette.text }]}>
                            Verify your email to get your QR travel pass and request reservations.
                        </Text>
                        <Button label="Verify" onPress={() => router.navigate('/pass')} />
                    </View>
                )}
                <AccountFeedback error={error} />
            </View>

            <View style={{ backgroundColor: palette.surface }}>
                <UnderlineTabs tabs={sections} value={section} onChange={setSection} />
            </View>

            <View style={styles.panel}>
                {section !== 'preferences' && <Text accessibilityRole="header" style={[styles.panelTitle, { color: palette.textMuted }]}>
                    {sections.find((item) => item.id === section)?.label}
                </Text>}
                {section === 'trips' && <TouristTrips account={account} token={token} refresh={refresh} />}
                {section === 'preferences' && <TouristPreferencesPanel account={account} token={token} refresh={refresh} />}
                {section === 'reservations' && <TouristReservationsPanel token={token} />}
                {section === 'details' && <TouristOrigin account={account} token={token} refresh={refresh} />}
            </View>
        </ScrollView>
    );
}

function Stat({ value, label }: { value: number; label: string }) {
    const palette = usePalette();

    return (
        <View accessible accessibilityLabel={`${value} ${label}`} style={styles.stat}>
            <Text style={[styles.statValue, { color: palette.text }]}>{value}</Text>
            <Text numberOfLines={1} style={[styles.statLabel, { color: palette.text }]}>{label}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1 },
    flex: { flex: 1 },
    wide: { alignSelf: 'stretch' },
    loader: { marginTop: 48 },
    centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
    signedOut: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14, maxWidth: 480, width: '100%', alignSelf: 'center' },
    signedOutTitle: { fontSize: 24, fontWeight: '800', letterSpacing: -0.5, marginTop: 6 },
    signedOutText: { fontSize: 15, lineHeight: 22, textAlign: 'center', marginBottom: 8 },
    profile: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 14, gap: 12 },
    profileTop: { flexDirection: 'row', alignItems: 'center', gap: 18 },
    stats: { flex: 1, flexDirection: 'row' },
    stat: { flex: 1, alignItems: 'center' },
    statValue: { fontSize: 19, fontWeight: '800' },
    statLabel: { fontSize: 13 },
    identity: { gap: 2 },
    nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    name: { fontSize: 15.5, fontWeight: '700', flexShrink: 1 },
    detail: { fontSize: 14, lineHeight: 20 },
    originRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
    actions: { flexDirection: 'row', gap: 8 },
    verify: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 14 },
    verifyText: { flex: 1, fontSize: 13.5, lineHeight: 19 },
    panel: { width: '100%', maxWidth: 720, alignSelf: 'center', padding: 14, paddingBottom: 32, gap: 12 },
    panelTitle: { fontSize: 13, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase', paddingHorizontal: 2 },
    menuDivider: { height: StyleSheet.hairlineWidth, marginVertical: 4 },
    menuFeedback: { paddingHorizontal: 20 },
});
