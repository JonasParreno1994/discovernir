import { getDocumentAsync, type DocumentPickerAsset } from 'expo-document-picker';
import { Image } from 'expo-image';
import { Platform, StyleSheet } from 'react-native';

import { apiBaseUrl } from '@/lib/api';

export async function chooseEnterpriseImage(maxBytes: number) {
    const result = await getDocumentAsync({ type: ['image/jpeg', 'image/png', 'image/webp'], base64: false });
    if (result.canceled) return;
    const asset = result.assets[0];
    if (asset.size && asset.size > maxBytes) throw new Error(`Choose a photo up to ${maxBytes / 1024 / 1024} MB.`);
    return asset;
}

export function appendEnterpriseImage(form: FormData, key: string, image: DocumentPickerAsset) {
    if (Platform.OS === 'web' && image.file) {
        form.append(key, image.file, image.name);
    } else {
        form.append(key, { uri: image.uri, name: image.name, type: image.mimeType ?? 'application/octet-stream' } as unknown as Blob);
    }
}

export function PrivateEnterpriseImage({ path, token, workspace, label }: {
    path: string; token: string; workspace: number; label: string;
}) {
    // Only send credentials to the configured API origin.
    if (!apiBaseUrl || !path.startsWith('/api/mobile/enterprise/') || path.startsWith('//')) return null;

    return <Image source={{ uri: `${apiBaseUrl}${path}`, headers: {
        Authorization: `Bearer ${token}`, 'X-Enterprise-Workspace': String(workspace),
    } }} accessibilityLabel={label} style={styles.photo} cachePolicy="none" contentFit="cover" />;
}

const styles = StyleSheet.create({ photo: { width: '100%', height: 150, borderRadius: 10 } });
