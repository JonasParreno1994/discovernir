import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TouristInput } from '@/components/tourist-form';
import { enterpriseRequest } from '@/lib/enterprise-api';
import { usePalette } from '@/lib/theme';

type Point = readonly [longitude: number, latitude: number];
type Boundary = { type: 'Polygon'; coordinates: Point[][] } | { type: 'MultiPolygon'; coordinates: Point[][][] };
type Coordinates = { latitude: string; longitude: string };
type Layout = { width: number; height: number };

function base64Ascii(value: string) {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    let encoded = '';
    for (let index = 0; index < value.length; index += 3) {
        const first = value.charCodeAt(index);
        const second = value.charCodeAt(index + 1) || 0;
        const third = value.charCodeAt(index + 2) || 0;
        encoded += alphabet[first >> 2] + alphabet[(first & 3) << 4 | second >> 4]
            + (index + 1 < value.length ? alphabet[(second & 15) << 2 | third >> 6] : '=')
            + (index + 2 < value.length ? alphabet[third & 63] : '=');
    }
    return encoded;
}

function makeMap(boundary: Boundary, { width, height }: Layout) {
    const rings = boundary.type === 'Polygon' ? boundary.coordinates : boundary.coordinates.flat();
    const points = rings.flat();
    if (points.length === 0 || width < 28 || height < 28) return null;

    const longitudes = points.map(([longitude]) => longitude);
    const latitudes = points.map(([, latitude]) => latitude);
    const west = Math.min(...longitudes);
    const east = Math.max(...longitudes);
    const south = Math.min(...latitudes);
    const north = Math.max(...latitudes);
    const longitudeCorrection = Math.cos((north + south) * Math.PI / 360);
    const scale = Math.min(
        (width - 24) / ((east - west) * longitudeCorrection),
        (height - 24) / (north - south),
    );
    if (!Number.isFinite(scale) || scale <= 0) return null;

    const xOffset = (width - (east - west) * longitudeCorrection * scale) / 2;
    const yOffset = (height - (north - south) * scale) / 2;
    const project = ([longitude, latitude]: Point) => [
        xOffset + (longitude - west) * longitudeCorrection * scale,
        yOffset + (north - latitude) * scale,
    ];
    const path = rings.filter((ring) => ring.length > 2).map((ring) =>
        ring.map((point, index) => {
            const [x, y] = project(point);
            return `${index ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
        }).join(' ') + ' Z',
    ).join(' ');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><path d="${path}" fill="#A0C8AC" fill-rule="evenodd" stroke="#396B49" stroke-width="1"/></svg>`;

    return {
        source: `data:image/svg+xml;base64,${base64Ascii(svg)}`,
        project,
        unproject: (x: number, y: number): Coordinates => ({
            latitude: (north - (y - yOffset) / scale).toFixed(7),
            longitude: (west + (x - xOffset) / (longitudeCorrection * scale)).toFixed(7),
        }),
    };
}

export function EnterpriseLocationPin({ lguId, coordinates, onChange, latitudeError, longitudeError, disabled }: {
    lguId: number;
    coordinates: Coordinates;
    onChange: (point: Coordinates) => void;
    latitudeError?: string;
    longitudeError?: string;
    disabled: boolean;
}) {
    const palette = usePalette();
    const [boundary, setBoundary] = useState<Boundary | null>(null);
    const [layout, setLayout] = useState<Layout>({ width: 0, height: 0 });

    useEffect(() => {
        if (!lguId) return;
        let active = true;
        void enterpriseRequest<{ boundary: Boundary | null }>(`/locations/${lguId}`)
            .then((result) => { if (active) setBoundary(result.boundary); })
            .catch(() => undefined);
        return () => { active = false; };
    }, [lguId]);

    const map = useMemo(() => boundary ? makeMap(boundary, layout) : null, [boundary, layout]);
    const { latitude, longitude } = coordinates;
    const marker = map && latitude.trim() && longitude.trim() ? map.project([Number(longitude), Number(latitude)]) : null;
    const visibleMarker = marker && marker[0] >= 0 && marker[1] >= 0 && marker[0] <= layout.width && marker[1] <= layout.height;

    return (
        <View style={styles.field}>
            <Text style={[styles.label, { color: palette.text }]}>Map Pin (Optional)</Text>
            {lguId > 0 && (
                <Pressable disabled={!map || disabled} accessible={false}
                    onLayout={(event) => setLayout(event.nativeEvent.layout)}
                    onPress={({ nativeEvent }) => { if (map) onChange(map.unproject(nativeEvent.locationX, nativeEvent.locationY)); }}
                    style={[styles.map, { backgroundColor: palette.chip }]}>
                    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                        {map && <Image accessibilityElementsHidden source={map.source} contentFit="fill" style={StyleSheet.absoluteFill} />}
                        {visibleMarker && (
                            <View style={[styles.pin, { left: marker[0] - 12, top: marker[1] - 24 }]}>
                                <Ionicons name="location" size={24} color={palette.brand} />
                            </View>
                        )}
                    </View>
                    {!map && <Text style={[styles.note, { color: palette.textMuted }]}>You can enter the coordinates below.</Text>}
                </Pressable>
            )}
            {map && <Text style={{ color: palette.textMuted }}>Tap the outline to set a pin, or enter coordinates.</Text>}
            <TouristInput label="Latitude" value={latitude} onChangeText={(text) => onChange({ ...coordinates, latitude: text })}
                error={latitudeError} keyboardType="numbers-and-punctuation" editable={!disabled} autoCapitalize="none" maxLength={12} />
            <TouristInput label="Longitude" value={longitude} onChangeText={(text) => onChange({ ...coordinates, longitude: text })}
                error={longitudeError} keyboardType="numbers-and-punctuation" editable={!disabled} autoCapitalize="none" maxLength={13} />
        </View>
    );
}

const styles = StyleSheet.create({
    field: { gap: 8 },
    label: { fontSize: 14, fontWeight: '700' },
    map: { height: 176, borderRadius: 12, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
    note: { paddingHorizontal: 10, textAlign: 'center' },
    pin: { position: 'absolute' },
});
