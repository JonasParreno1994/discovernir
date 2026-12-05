import { Directory, File, Paths } from 'expo-file-system';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { EnterpriseCard, EnterpriseCopy, EnterpriseFeedback, EnterprisePager, type Page } from '@/components/enterprise-ui';
import { Button } from '@/components/ui';
import { enterpriseUrl } from '@/lib/enterprise-api';
import { useEnterpriseSession } from '@/lib/enterprise-session';
import { usePalette } from '@/lib/theme';
import { useEnterpriseResource } from '@/lib/use-enterprise-workspace';

type Arrival = { date: string; total: number };
const filename = 'tourist-arrival-summary.csv';

export function EnterpriseArrivals({ token, workspace }: { token: string; workspace: number }) {
    const palette = usePalette();
    const { expireSession } = useEnterpriseSession();
    const [page, setPage] = useState(1);
    const [exporting, setExporting] = useState(false);
    const [exportError, setExportError] = useState<string>();
    const result = useEnterpriseResource<{ arrivals: Page<Arrival> }>(`/arrival-summary?page=${page}`, token, workspace);
    const arrivals = result.data?.arrivals;

    async function exportCsv() {
        setExporting(true);
        setExportError(undefined);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 30_000);
        try {
            const response = await fetch(enterpriseUrl('/arrival-summary/export'), {
                headers: { Accept: 'text/csv, application/json', Authorization: `Bearer ${token}`, 'X-Enterprise-Workspace': String(workspace) },
                credentials: 'omit', signal: controller.signal,
            });
            if (response.status === 401) {
                await expireSession(token);
                return;
            }
            if (!response.ok) throw new Error('Could not export the arrival summary. Try again.');
            const csv = await response.text();
            clearTimeout(timer);

            if (Platform.OS === 'web') {
                const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
                const link = document.createElement('a');
                link.href = url;
                link.download = filename;
                link.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
            } else {
                if (!(await isAvailableAsync())) throw new Error('Saving files is unavailable on this device.');
                const directory = new Directory(Paths.cache, `arrival-summary-${Date.now()}`);
                directory.create();
                const file = new File(directory, filename);
                try {
                    file.create();
                    await file.write(csv);
                    await shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Save tourist arrival summary' });
                } finally {
                    // Leave time for the receiving app to read through the share sheet.
                    setTimeout(() => {
                        try { if (directory.exists) directory.delete(); } catch { /* Cache can be reclaimed later. */ }
                    }, 60_000);
                }
            }
        } catch (error) {
            setExportError(error instanceof Error ? error.message : 'Could not export the arrival summary.');
        } finally {
            clearTimeout(timer);
            setExporting(false);
        }
    }

    return <EnterpriseCard title="Daily tourist arrivals">
        <EnterpriseCopy>Counts include everyone in each checked-in party. Dates follow Philippine time.</EnterpriseCopy>
        <Button label={exporting ? 'Exporting…' : 'Export CSV'} icon="download-outline" disabled={exporting || !arrivals}
            onPress={() => void exportCsv()} />
        <EnterpriseFeedback error={exportError ?? result.error} busy={result.loading} />
        {result.error && <Button label="Try again" variant="secondary" onPress={result.refresh} />}
        {arrivals && <>
            <View style={[styles.row, { backgroundColor: palette.chip }]}>
                <Text accessibilityRole="header" style={[styles.date, styles.heading, { color: palette.text }]}>Date (YYYY-MM-DD)</Text>
                <Text accessibilityRole="header" style={[styles.total, styles.heading, { color: palette.text }]}>Number of tourist arrivals</Text>
            </View>
            {arrivals.data.map(({ date, total }) => <View key={date} style={[styles.row, styles.line, { borderColor: palette.border }]}>
                <Text style={[styles.date, { color: palette.text }]}>{date}</Text>
                <Text style={[styles.total, { color: palette.text }]}>{total.toLocaleString()}</Text>
            </View>)}
            {!arrivals.data.length && <EnterpriseCopy>No tourist arrivals recorded yet.</EnterpriseCopy>}
            <EnterprisePager page={arrivals} onChange={setPage} />
        </>}
    </EnterpriseCard>;
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, paddingVertical: 10 },
    line: { borderBottomWidth: StyleSheet.hairlineWidth },
    heading: { fontSize: 13, fontWeight: '700' },
    date: { flex: 1 },
    total: { flex: 1, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
