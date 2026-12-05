import { type PropsWithChildren, type ReactNode } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui';
import { usePalette } from '@/lib/theme';

export type Page<T> = { data: T[]; current_page: number; last_page: number };

export function EnterpriseScreen({ children, footer }: PropsWithChildren<{ footer?: ReactNode }>) {
    const palette = usePalette();
    return (
        <SafeAreaView edges={['bottom']} style={[styles.screen, { backgroundColor: palette.background }]}>
            <ScrollView style={styles.screen} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>{children}</ScrollView>
            {footer}
        </SafeAreaView>
    );
}

export function EnterpriseCard({ title, children }: PropsWithChildren<{ title: string }>) {
    const palette = usePalette();
    return (
        <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>{title}</Text>
            {children}
        </View>
    );
}

export function EnterpriseCopy({ children }: PropsWithChildren) {
    const palette = usePalette();
    return <Text style={[styles.text, { color: palette.textMuted }]}>{children}</Text>;
}

export function EnterpriseFeedback({ error, success, busy }: { error?: string; success?: string; busy?: boolean }) {
    const palette = usePalette();
    return <>
        {busy && <ActivityIndicator color={palette.brand} accessibilityLabel="Loading" />}
        {error && <Text accessibilityRole="alert" selectable style={[styles.text, { color: palette.danger }]}>{error}</Text>}
        {success && <Text accessibilityLiveRegion="polite" style={[styles.text, { color: palette.brand }]}>{success}</Text>}
    </>;
}

export function EnterprisePager({ page, onChange }: { page?: Page<unknown>; onChange: (page: number) => void }) {
    if (!page || page.last_page < 2) return null;
    return (
        <View style={styles.pager}>
            <Button label="Previous" variant="secondary" disabled={page.current_page <= 1} onPress={() => onChange(page.current_page - 1)} />
            <EnterpriseCopy>{page.current_page} of {page.last_page}</EnterpriseCopy>
            <Button label="Next" variant="secondary" disabled={page.current_page >= page.last_page} onPress={() => onChange(page.current_page + 1)} />
        </View>
    );
}

export function statusLabel(status: string) {
    return status.replaceAll('_', ' ').replace(/^\w/, (character) => character.toUpperCase());
}

const styles = StyleSheet.create({
    screen: { flex: 1 },
    content: { width: '100%', maxWidth: 720, alignSelf: 'center', padding: 16, paddingBottom: 32, gap: 14 },
    card: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 11 },
    title: { fontSize: 18, fontWeight: '700' },
    text: { fontSize: 14, lineHeight: 21 },
    pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
});
