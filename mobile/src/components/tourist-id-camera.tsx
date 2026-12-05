import { CameraView, useCameraPermissions } from 'expo-camera';
import type { DocumentPickerAsset } from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useEffect, useRef, useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TouristButton, TouristError } from '@/components/tourist-form';
import { usePalette } from '@/lib/theme';

export function TouristIdCamera({ label, onCapture, onClose }: {
    label: string;
    onCapture: (asset: DocumentPickerAsset) => void;
    onClose: () => void;
}) {
    const palette = usePalette();
    const camera = useRef<CameraView>(null);
    const captureBusy = useRef(false);
    const [permission, requestPermission] = useCameraPermissions();
    const [ready, setReady] = useState(false);
    const [capturing, setCapturing] = useState(false);
    const [error, setError] = useState<string>();
    const mounted = useRef(false);

    useEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; };
    }, []);

    async function takePhoto() {
        if (!ready || !camera.current || captureBusy.current) return;
        captureBusy.current = true;
        setCapturing(true);
        setError(undefined);
        try {
            const photo = await camera.current.takePictureAsync({ quality: 0.65, exif: false });
            const file = new File(photo.uri);
            if (!mounted.current) {
                if (file.exists) file.delete();
                return;
            }
            if (!file.exists) throw new Error('Camera photo unavailable.');
            onCapture({ uri: file.uri, name: `${label}.jpg`, size: file.size, mimeType: 'image/jpeg', lastModified: Date.now() });
        } catch {
            if (mounted.current) setError('Could not take the photo. Try again or choose an existing file.');
        } finally {
            captureBusy.current = false;
            if (mounted.current) setCapturing(false);
        }
    }

    return (
        <Modal visible animationType="slide" onRequestClose={() => { if (!captureBusy.current) onClose(); }}>
            <SafeAreaView style={[styles.screen, { backgroundColor: palette.background }]}>
                <Text accessibilityRole="header" style={[styles.heading, { color: palette.text }]}>Photograph your ID</Text>
                <Text style={{ color: palette.textMuted }}>Keep the entire ID inside the frame. Make sure your name is sharp and there is no glare.</Text>
                {permission?.granted ? (
                    <View style={styles.preview}>
                        <CameraView ref={camera} facing="back" style={StyleSheet.absoluteFill} onCameraReady={() => setReady(true)}
                            onMountError={() => { setReady(false); setError('Camera unavailable. Close it and choose an existing file.'); }} />
                        <View pointerEvents="none" style={styles.frame} />
                    </View>
                ) : (
                    <>
                        <Text style={{ color: palette.textMuted }}>Allow camera access to take a photo. You can also choose an existing file.</Text>
                        {permission?.canAskAgain && <TouristButton label="Allow camera access" onPress={() => {
                            void requestPermission().catch(() => setError('Could not request camera access.'));
                        }} />}
                    </>
                )}
                <TouristError message={error} />
                {permission?.granted && <TouristButton label={capturing ? 'Taking photo…' : 'Take photo'} disabled={!ready || capturing}
                    onPress={() => void takePhoto()} />}
                <TouristButton label="Close camera" secondary disabled={capturing} onPress={onClose} />
            </SafeAreaView>
        </Modal>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, gap: 14, paddingHorizontal: 16, paddingVertical: 12 },
    heading: { fontSize: 23, fontWeight: '800' },
    preview: { flex: 1, minHeight: 160, borderRadius: 16, overflow: 'hidden', backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
    frame: { width: '85%', aspectRatio: 1.55, borderColor: '#fff', borderWidth: 2, borderRadius: 13 },
});
