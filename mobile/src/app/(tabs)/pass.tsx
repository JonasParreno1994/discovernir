import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PassPromo } from '@/components/feed/pass-promo';
import { TouristOrigin, TouristTravelPass, saveTravelPass } from '@/components/tourist-account-profile';
import { AccountFeedback, useAccountAction } from '@/components/tourist-account-ui';
import { Button, IconButton, ScreenHeader } from '@/components/ui';
import { deepGradient, usePalette } from '@/lib/theme';
import type { TouristAccount } from '@/lib/tourist-api';
import { describeCurrentTrip, describeOrigin } from '@/lib/tourist-format';
import { useTouristSession } from '@/lib/tourist-session';
import { useTouristAccount } from '@/lib/use-tourist-account';

export default function PassScreen() {
    const palette = usePalette();
    const router = useRouter();
    const { token, loading } = useTouristSession();

    if (loading) {
        return (
            <View style={[styles.screen, { backgroundColor: palette.background }]}>
                <ScreenHeader title="Travel Pass" />
                <ActivityIndicator accessibilityLabel="Loading tourist session" color={palette.brand} style={styles.loader} />
            </View>
        );
    }

    if (!token) {
        return (
            <View style={[styles.screen, { backgroundColor: palette.background }]}>
                <ScreenHeader title="Travel Pass" />
                <ScrollView contentContainerStyle={styles.content}>
                    <PassPromo onRegister={() => router.push('/tourist/register')} onSignIn={() => router.push('/tourist/login')} />
                    <Text style={[styles.note, { color: palette.textMuted }]}>
                        Already registered on the Discover NIR website? Sign in with the same email and password.
                    </Text>
                </ScrollView>
            </View>
        );
    }

    return <SignedInPass key={token} token={token} />;
}

function SignedInPass({ token }: { token: string }) {
    const palette = usePalette();
    const router = useRouter();
    const { account, error, refreshing, refresh } = useTouristAccount(token);
    const save = useAccountAction(token);
    const ready = Boolean(account?.user.email_verified && account.visitQr);
    const saveLabel = Platform.OS === 'web' ? 'Download QR code' : 'Save or share QR code';

    function saveQr() {
        void save.run(() => saveTravelPass(token));
    }

    if (account?.requiresTravelPreferences) return <Redirect href="/tourist" />;

    return (
        <View style={[styles.screen, { backgroundColor: palette.background }]}>
            <ScreenHeader title="Travel Pass" actions={ready ? (
                <IconButton icon="share-outline" label={saveLabel} disabled={save.pending} onPress={saveQr} />
            ) : undefined} />
            {!account ? (
                <View style={styles.centered}>
                    {error ? (
                        <>
                            <AccountFeedback error={error} />
                            <Button label="Try again" onPress={() => void refresh()} />
                        </>
                    ) : <ActivityIndicator accessibilityLabel="Loading your travel pass" color={palette.brand} />}
                </View>
            ) : (
                <ScrollView
                    contentContainerStyle={styles.content}
                    keyboardShouldPersistTaps="handled"
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()}
                        colors={[palette.brand]} tintColor={palette.brand} />}
                >
                    {ready ? (
                        <>
                            <PassCard account={account} />
                            <Button label={save.pending ? 'Preparing…' : saveLabel} icon="download-outline" disabled={save.pending}
                                onPress={saveQr} />
                            <Button label="Trips and companions" icon="people-outline" variant="secondary"
                                onPress={() => router.navigate({ pathname: '/tourist', params: { tab: 'trips' } })} />
                            <AccountFeedback error={save.error || error} />
                        </>
                    ) : (
                        <>
                            <TouristTravelPass account={account} token={token} refresh={refresh} />
                            {account.user.email_verified && !account.origin && (
                                <TouristOrigin account={account} token={token} refresh={refresh} />
                            )}
                        </>
                    )}
                </ScrollView>
            )}
        </View>
    );
}

/** The QR check-in pass, laid out like a boarding pass. */
function PassCard({ account }: { account: TouristAccount }) {
    const palette = usePalette();
    const [showCode, setShowCode] = useState(false);

    return (
        <View style={[styles.card, { backgroundColor: palette.surface }]}>
            <View style={[styles.cardTop, { backgroundImage: deepGradient }]}>
                <View style={styles.cardBrand}>
                    <Ionicons name="compass" size={18} color="#FFFFFF" />
                    <Text style={styles.cardKicker}>NIR Tourist Travel Pass</Text>
                    <View style={styles.flex} />
                    <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" />
                    <Text style={styles.verified}>Verified</Text>
                </View>
                <Text accessibilityRole="header" numberOfLines={2} style={styles.name}>{account.user.name}</Text>
                <Text numberOfLines={1} style={styles.email}>{account.user.email}</Text>
                <View style={styles.fields}>
                    <PassField label="From" value={describeOrigin(account) ?? 'Not set'} />
                    <PassField label="Trip" value={describeCurrentTrip(account)} />
                    <PassField label="Companions" value={String(account.companionNames.length)} narrow />
                </View>
            </View>

            <View aria-hidden style={styles.perforation}>
                <View style={[styles.notch, styles.notchLeft, { backgroundColor: palette.background }]} />
                <View style={[styles.dashes, { borderColor: palette.border }]} />
                <View style={[styles.notch, styles.notchRight, { backgroundColor: palette.background }]} />
            </View>

            <View style={styles.cardBottom}>
                <View style={styles.qrFrame}>
                    <Image source={account.visitQr} cachePolicy="none" contentFit="contain" style={styles.qr}
                        accessibilityLabel="Your tourist check-in QR code" />
                </View>
                <Text style={[styles.hint, { color: palette.textMuted }]}>
                    Show this code to enterprise staff when you arrive. They record your name, place of origin, and companions.
                </Text>
                {account.visitCode ? (
                    <Pressable accessibilityRole="button" accessibilityLabel={showCode ? `Manual check-in code ${account.visitCode}` : 'Show manual check-in code'}
                        onPress={() => setShowCode((value) => !value)} style={[styles.codeButton, { backgroundColor: palette.chip }]}>
                        <Ionicons name={showCode ? 'eye-off-outline' : 'eye-outline'} size={18} color={palette.text} />
                        <Text selectable={showCode} style={[styles.code, { color: palette.text }]}>
                            {showCode ? account.visitCode : 'Show manual code'}
                        </Text>
                    </Pressable>
                ) : null}
            </View>
        </View>
    );
}

function PassField({ label, value, narrow = false }: { label: string; value: string; narrow?: boolean }) {
    return (
        <View style={[styles.field, narrow && styles.fieldNarrow]}>
            <Text style={styles.fieldLabel}>{label}</Text>
            <Text numberOfLines={2} style={styles.fieldValue}>{value}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1 },
    flex: { flex: 1 },
    loader: { marginTop: 48 },
    centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
    content: { width: '100%', maxWidth: 560, alignSelf: 'center', padding: 16, paddingBottom: 32, gap: 12 },
    note: { fontSize: 14, lineHeight: 20, textAlign: 'center', paddingHorizontal: 12 },
    card: { borderRadius: 26, overflow: 'hidden', boxShadow: '0px 10px 30px rgba(13, 44, 27, 0.16)', marginBottom: 6 },
    cardTop: { padding: 20, gap: 4 },
    cardBrand: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 12 },
    cardKicker: { color: '#FFFFFF', fontSize: 12, fontWeight: '800', letterSpacing: 1.1, textTransform: 'uppercase' },
    verified: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
    name: { color: '#FFFFFF', fontSize: 26, lineHeight: 30, fontWeight: '800', letterSpacing: -0.6 },
    email: { color: 'rgba(255,255,255,0.82)', fontSize: 14 },
    fields: { flexDirection: 'row', gap: 12, marginTop: 16 },
    field: { flex: 1, gap: 3 },
    fieldNarrow: { flex: 0.75 },
    fieldLabel: { color: 'rgba(255,255,255,0.72)', fontSize: 11, fontWeight: '800', letterSpacing: 0.9, textTransform: 'uppercase' },
    fieldValue: { color: '#FFFFFF', fontSize: 14, fontWeight: '700', lineHeight: 19 },
    perforation: { height: 28, flexDirection: 'row', alignItems: 'center' },
    notch: { width: 28, height: 28, borderRadius: 14 },
    notchLeft: { marginLeft: -14 },
    notchRight: { marginRight: -14 },
    dashes: { flex: 1, borderTopWidth: 2, borderStyle: 'dashed', marginHorizontal: 6 },
    cardBottom: { alignItems: 'center', paddingHorizontal: 20, paddingBottom: 22, gap: 14 },
    qrFrame: { width: '100%', maxWidth: 260, aspectRatio: 1, padding: 12, borderRadius: 18, backgroundColor: '#FFFFFF' },
    qr: { flex: 1 },
    hint: { fontSize: 13.5, lineHeight: 19, textAlign: 'center' },
    codeButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, borderRadius: 22 },
    code: { fontSize: 15, fontWeight: '700', letterSpacing: 1 },
});
