import { CameraView, useCameraPermissions } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EnterpriseCard, EnterpriseCopy, EnterpriseFeedback, EnterprisePager, type Page } from '@/components/enterprise-ui';
import { TouristChoice, TouristInput } from '@/components/tourist-form';
import { Button } from '@/components/ui';
import { usePalette } from '@/lib/theme';
import { useEnterpriseAction, useEnterpriseResource } from '@/lib/use-enterprise-workspace';

type VisitKind = 'overnight' | 'day_tour';
type Visit = {
    id: number; guest: string; origin: { province?: string; municipality?: string; country?: string } | null;
    partySize: number; companionNames: string[]; visitType: VisitKind | null;
    visitedAt: string; checkedOutAt: string | null;
};

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function EnterpriseVisits({ token, workspace, scanOnOpen = false }: {
    token: string;
    workspace: number;
    scanOnOpen?: boolean;
}) {
    const palette = usePalette();
    const [page, setPage] = useState(1);
    const result = useEnterpriseResource<{ arrivals: { today: number; total: number }; visits: Page<Visit> }>(`/guest-visits?page=${page}`, token, workspace);
    const action = useEnterpriseAction(token, workspace);
    const [, requestPermission, getPermission] = useCameraPermissions({ get: false });
    const [requestingScan, setRequestingScan] = useState(scanOnOpen);
    const permissionRequest = useRef<ReturnType<typeof requestPermission> | null>(null);
    const [scannerOpen, setScannerOpen] = useState(false);
    const [scanError, setScanError] = useState<string>();
    const scanAccepted = useRef(false);
    const [code, setCode] = useState('');
    const [kind, setKind] = useState<VisitKind>('day_tour');
    const [party, setParty] = useState('');

    useEffect(() => {
        if (!requestingScan) return;

        let active = true;
        permissionRequest.current ??= getPermission().then((access) =>
            access.granted || !access.canAskAgain ? access : requestPermission(),
        );
        void permissionRequest.current.then((access) => {
            if (!active) return;
            if (!access.granted) {
                setScanError('Camera access is needed to scan a pass. Enter the code manually or enable camera access in settings.');
                return;
            }
            scanAccepted.current = false;
            setScannerOpen(true);
        }).catch(() => {
            if (active) setScanError('Could not open the camera. Enter the code manually.');
        }).finally(() => {
            if (active) {
                permissionRequest.current = null;
                setRequestingScan(false);
            }
        });

        return () => { active = false; };
    }, [getPermission, requestPermission, requestingScan]);

    function openScanner() {
        setScanError(undefined);
        setRequestingScan(true);
    }

    function scanned(raw: string) {
        if (scanAccepted.current) return;
        const value = raw.trim();
        if (!uuid.test(value)) {
            setScanError('This QR code is not a Discover NIR travel pass.');
            return;
        }
        scanAccepted.current = true;
        setCode(value.toLowerCase());
        setScanError(undefined);
        setScannerOpen(false);
    }

    async function checkIn() {
        const body = { code: code.trim().toLowerCase(), visit_type: kind, ...(party.trim() ? { party_size: party.trim() } : {}) };
        if (await action.run('/guest-visits', { method: 'POST', body }, 'Guest check-in recorded.')) {
            setCode('');
            setParty('');
            if (page === 1) result.refresh(); else setPage(1);
        }
    }

    async function checkOut(visit: Visit) {
        if (await action.run(`/guest-visits/${visit.id}/checkout`, { method: 'PATCH' }, 'Guest checkout recorded.')) result.refresh();
    }

    return <>
        <EnterpriseCard title="Record a guest visit">
            <Button label={requestingScan ? 'Opening camera…' : 'Scan Tourist'} icon="qr-code-outline" style={styles.scanButton}
                disabled={action.pending || requestingScan} onPress={openScanner} />
            {!scannerOpen && <EnterpriseFeedback error={scanError} />}
            <TouristInput label="Tourist travel pass code" value={code} onChangeText={setCode} autoCapitalize="none" editable={!action.pending} />
            <TouristChoice<VisitKind> label="Visit type" value={kind} options={[
                { label: 'Day tour', value: 'day_tour' }, { label: 'Overnight', value: 'overnight' },
            ]} onChange={setKind} />
            <TouristInput label="Party size (optional)" value={party} onChangeText={setParty} keyboardType="number-pad" editable={!action.pending} />
            <EnterpriseFeedback error={action.error} success={action.success} busy={action.pending} />
            <Button label="Record check-in" disabled={action.pending || !uuid.test(code.trim())} onPress={() => void checkIn()} />
        </EnterpriseCard>
        <EnterpriseFeedback error={result.error} busy={result.loading} />
        {result.error && <Button label="Retry visit history" onPress={result.refresh} />}
        {result.data && <>
            <EnterpriseCard title="Guest arrivals">
                <EnterpriseCopy>{result.data.arrivals.today} today · {result.data.arrivals.total} total</EnterpriseCopy>
                <Button label="Refresh visits" icon="refresh-outline" variant="secondary" onPress={result.refresh} />
            </EnterpriseCard>
            {!result.data.visits.data.length && <EnterpriseCopy>No guest visits recorded yet.</EnterpriseCopy>}
            {result.data.visits.data.map((visit) => <EnterpriseCard key={visit.id} title={visit.guest}>
                <EnterpriseCopy>{visit.visitedAt} · {visit.partySize} guests{visit.visitType ? ` · ${visit.visitType === 'overnight' ? 'Overnight' : 'Day tour'}` : ''}</EnterpriseCopy>
                {visit.origin && <EnterpriseCopy>{visit.origin.country ?? [visit.origin.municipality, visit.origin.province].filter(Boolean).join(', ')}</EnterpriseCopy>}
                {visit.companionNames?.length > 0 && <EnterpriseCopy>{visit.companionNames.join(', ')}</EnterpriseCopy>}
                {visit.checkedOutAt && <EnterpriseCopy>Checked out {visit.checkedOutAt}</EnterpriseCopy>}
                {visit.visitType && !visit.checkedOutAt && <Button label="Record checkout" variant="secondary" disabled={action.pending} onPress={() => void checkOut(visit)} />}
            </EnterpriseCard>)}
            <EnterprisePager page={result.data.visits} onChange={setPage} />
        </>}
        {scannerOpen && <Modal visible animationType="slide" onRequestClose={() => setScannerOpen(false)}>
            <SafeAreaView style={[styles.scanner, { backgroundColor: palette.background }]}>
                <EnterpriseCard title="Scan Tourist">
                    <EnterpriseCopy>Center the travel pass QR code in the camera.</EnterpriseCopy>
                    <EnterpriseFeedback error={scanError} />
                    <Button label="Close scanner" variant="secondary" onPress={() => setScannerOpen(false)} />
                </EnterpriseCard>
                <View style={styles.viewfinder}>
                    <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                        onBarcodeScanned={({ data }) => scanned(data)} onMountError={() => {
                            setScannerOpen(false);
                            setScanError('The camera is unavailable. Enter the code manually.');
                        }} />
                </View>
            </SafeAreaView>
        </Modal>}
    </>;
}

const styles = StyleSheet.create({
    scanButton: { minHeight: 54 },
    scanner: { flex: 1, padding: 16, gap: 12 },
    viewfinder: { flex: 1, borderRadius: 18, overflow: 'hidden', backgroundColor: '#000' },
});
