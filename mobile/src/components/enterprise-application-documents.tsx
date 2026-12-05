import { File, Paths } from 'expo-file-system';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import { useState } from 'react';
import { Platform, Text } from 'react-native';

import type { EnterpriseApplication } from '@/components/enterprise-application-form';
import { TouristButton, TouristError } from '@/components/tourist-form';
import { enterpriseUrl } from '@/lib/enterprise-api';
import { useEnterpriseSession } from '@/lib/enterprise-session';
import { usePalette } from '@/lib/theme';
import { TouristApiError } from '@/lib/tourist-api';

type DocumentKind = 'permit' | 'authorization';
const documentFormats = {
    pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
};

function detectExtension(type: string, disposition: string) {
    const extension = Object.entries(documentFormats).find(([, mime]) => mime === type)?.[0]
        ?? disposition.match(/\.(pdf|jpe?g|png)\b/i)?.[1].toLowerCase();
    return extension && extension in documentFormats ? extension as keyof typeof documentFormats : undefined;
}

async function openDocument(reference: string, kind: DocumentKind, token: string) {
    const path = `/applications/${encodeURIComponent(reference)}/documents/${kind}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30_000);
    let bytes: ArrayBuffer;
    let extension: keyof typeof documentFormats | undefined;
    try {
        const response = await fetch(enterpriseUrl(path), {
            headers: { Authorization: `Bearer ${token}` }, credentials: 'omit', signal: controller.signal,
        });
        if (!response.ok) throw new TouristApiError(response.status, 'Could not download this document. Try again.');

        extension = detectExtension(response.headers.get('Content-Type')?.split(';')[0] ?? '', response.headers.get('Content-Disposition') ?? '');
        bytes = await response.arrayBuffer();
    } finally {
        clearTimeout(timeout);
    }

    const filename = `enterprise-${kind}.${extension ?? 'bin'}`;
    const mimeType = extension ? documentFormats[extension] : 'application/octet-stream';
    if (Platform.OS === 'web') {
        const url = URL.createObjectURL(new Blob([bytes], { type: mimeType }));
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return;
    }

    if (!(await isAvailableAsync())) throw new Error('Opening or saving files is unavailable on this device.');
    const file = new File(Paths.cache, `${Date.now()}-${filename}`);
    file.create();
    try {
        await file.write(bytes);
        await shareAsync(file.uri, { mimeType, dialogTitle: 'Open or save document' });
    } finally {
        // Give the receiving app time to open the file through the system share sheet.
        setTimeout(() => {
            try {
                if (file.exists) file.delete();
            } catch {
                // The operating system can reclaim the cache if the file is still in use.
            }
        }, 60_000);
    }
}

export function EnterpriseApplicationDocuments({ application, token }: { application: EnterpriseApplication; token: string }) {
    const palette = usePalette();
    const { expireSession } = useEnterpriseSession();
    const [pending, setPending] = useState<DocumentKind | null>(null);
    const [error, setError] = useState('');

    async function download(kind: DocumentKind) {
        if (pending) return;
        setPending(kind);
        setError('');
        try {
            await openDocument(application.reference, kind, token);
        } catch (reason) {
            if (reason instanceof TouristApiError && reason.status === 401) void expireSession(token);
            setError(reason instanceof Error ? reason.message : 'Could not open the document.');
        } finally {
            setPending(null);
        }
    }

    return (
        <>
            {application.has_permit ? (
                <TouristButton secondary label={pending === 'permit' ? 'Opening Permit…' : 'Open or Save Permit'}
                    onPress={() => void download('permit')} disabled={pending !== null} />
            ) : <Text style={{ color: palette.textMuted }}>No permit copy has been provided.</Text>}
            {application.has_authorization && (
                <TouristButton secondary label={pending === 'authorization' ? 'Opening Authorization…' : 'Open or Save Authorization'}
                    onPress={() => void download('authorization')} disabled={pending !== null} />
            )}
            <TouristError message={error} />
        </>
    );
}
