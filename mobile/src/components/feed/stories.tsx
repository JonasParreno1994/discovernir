import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import {
    AccessibilityInfo, Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, RingAvatar } from '@/components/ui';
import type { IconName } from '@/lib/icons';
import { usePalette } from '@/lib/theme';

export type StoryItem = {
    key: string;
    label: string;
    image?: string;
    icon?: IconName;
    ring: 'gradient' | 'muted';
    selected?: boolean;
    hint?: string;
    onPress: () => void;
};

/** A row of round story bubbles, like the top of a social feed. */
export function StoryRail({ items }: { items: StoryItem[] }) {
    const palette = usePalette();

    return (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
            {items.map((item) => (
                <Pressable key={item.key} accessibilityRole="button" accessibilityLabel={item.label} accessibilityHint={item.hint}
                    accessibilityState={item.selected === undefined ? undefined : { selected: item.selected }}
                    onPress={item.onPress} style={({ pressed }) => [styles.story, pressed && styles.pressed]}>
                    <RingAvatar size={72} image={item.image} icon={item.icon} ring={item.ring} />
                    <Text numberOfLines={1} style={[
                        styles.storyLabel, { color: palette.text }, item.selected && styles.storyLabelSelected,
                    ]}>
                        {item.label}
                    </Text>
                </Pressable>
            ))}
        </ScrollView>
    );
}

const storyDuration = 5000;

/** Full-screen photo stories with progress bars. Tap the sides to move, hold to pause. */
export function StoryViewer({ photos, author, logo, title, description, onClose, onExplore, onMap }: {
    photos: string[];
    author: string;
    logo?: string;
    title: string;
    description: string;
    onClose: () => void;
    onExplore: () => void;
    onMap: () => void;
}) {
    const insets = useSafeAreaInsets();
    const [index, setIndex] = useState(0);
    const [paused, setPaused] = useState(false);
    const [reduceMotion, setReduceMotion] = useState(false);
    const [progress] = useState(() => new Animated.Value(0));
    const elapsed = useRef(0);
    const total = photos.length;
    const next = photos[index + 1];

    useEffect(() => {
        const id = progress.addListener(({ value }) => { elapsed.current = value; });
        return () => progress.removeListener(id);
    }, [progress]);

    useEffect(() => {
        let mounted = true;
        void AccessibilityInfo.isReduceMotionEnabled()
            .then((value) => { if (mounted) setReduceMotion(value); })
            .catch(() => undefined);
        return () => { mounted = false; };
    }, []);

    useEffect(() => {
        if (next) void Image.prefetch(next).catch(() => undefined);
    }, [next]);

    useEffect(() => {
        if (paused || reduceMotion || total === 0) return;

        const animation = Animated.timing(progress, {
            toValue: 1,
            duration: Math.max(0, 1 - elapsed.current) * storyDuration,
            easing: Easing.linear,
            useNativeDriver: false,
        });
        animation.start(({ finished }) => {
            if (!finished) return;
            if (index + 1 >= total) {
                onClose();
                return;
            }
            progress.setValue(0);
            elapsed.current = 0;
            setIndex(index + 1);
        });
        return () => animation.stop();
    }, [index, onClose, paused, progress, reduceMotion, total]);

    function show(target: number) {
        if (target >= total) {
            onClose();
            return;
        }
        progress.setValue(0);
        elapsed.current = 0;
        setIndex(Math.max(0, target));
    }

    const fill = progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

    return (
        <Modal visible animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
            <View style={styles.viewer}>
                {photos[index] && (
                    <Image source={photos[index]} style={StyleSheet.absoluteFill} contentFit="cover" transition={reduceMotion ? 0 : 250}
                        accessibilityLabel={`${title}, photo ${index + 1} of ${total}`} />
                )}
                <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.scrim]} />

                <View style={styles.touchZones}>
                    <Pressable accessibilityRole="button" accessibilityLabel="Previous photo" onPress={() => show(index - 1)}
                        onPressIn={() => setPaused(true)} onPressOut={() => setPaused(false)} onLongPress={() => undefined}
                        style={styles.previousZone} />
                    <Pressable accessibilityRole="button" accessibilityLabel="Next photo" onPress={() => show(index + 1)}
                        onPressIn={() => setPaused(true)} onPressOut={() => setPaused(false)} onLongPress={() => undefined}
                        style={styles.nextZone} />
                </View>

                <View pointerEvents="box-none" style={[styles.top, { paddingTop: insets.top + 8 }]}>
                    <View style={styles.bars}>
                        {photos.map((photo, position) => (
                            <View key={`${photo}-${position}`} style={styles.track}>
                                <Animated.View style={[
                                    styles.fill,
                                    { width: position < index ? '100%' : position === index ? (reduceMotion ? '100%' : fill) : '0%' },
                                ]} />
                            </View>
                        ))}
                    </View>
                    <View style={styles.author}>
                        <View style={styles.authorLogo}>
                            {logo ? <Image source={logo} style={styles.authorImage} contentFit="contain" />
                                : <Ionicons name="compass" size={18} color="#20663F" />}
                        </View>
                        <Text numberOfLines={1} style={styles.authorName}>{author}</Text>
                        <Text style={styles.authorMeta}>{index + 1}/{total}</Text>
                        <View style={styles.spacer} />
                        <Pressable accessibilityRole="button" accessibilityLabel="Close stories" hitSlop={8} onPress={onClose} style={styles.close}>
                            <Ionicons name="close" size={30} color="#FFFFFF" />
                        </Pressable>
                    </View>
                </View>

                <View pointerEvents="box-none" style={[styles.bottom, { paddingBottom: insets.bottom + 20 }]}>
                    <Text accessibilityRole="header" style={styles.title}>{title}</Text>
                    <Text style={styles.description}>{description}</Text>
                    <View style={styles.buttons}>
                        <Button label="Explore destinations" icon="search" variant="light" onPress={onExplore} style={styles.button} />
                        <Button label="Open map" icon="map-outline" variant="ghost" onPress={onMap} style={styles.button} />
                    </View>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    rail: { paddingHorizontal: 10, paddingVertical: 10, gap: 4 },
    story: { width: 84, alignItems: 'center', gap: 5 },
    pressed: { opacity: 0.65 },
    storyLabel: { fontSize: 12, maxWidth: 80 },
    storyLabelSelected: { fontWeight: '700' },
    viewer: { flex: 1, backgroundColor: '#000000' },
    scrim: { backgroundImage: 'linear-gradient(180deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0) 22%, rgba(0,0,0,0) 48%, rgba(0,0,0,0.82) 100%)' },
    touchZones: { ...StyleSheet.absoluteFill, flexDirection: 'row' },
    previousZone: { flex: 1 },
    nextZone: { flex: 2 },
    top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 10, gap: 10 },
    bars: { flexDirection: 'row', gap: 4 },
    track: { flex: 1, height: 2.5, borderRadius: 2, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.38)' },
    fill: { height: '100%', backgroundColor: '#FFFFFF' },
    author: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingLeft: 4 },
    authorLogo: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    authorImage: { width: 26, height: 26 },
    authorName: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '700', flexShrink: 1 },
    authorMeta: { color: 'rgba(255,255,255,0.75)', fontSize: 13 },
    spacer: { flex: 1 },
    close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, gap: 10 },
    title: { color: '#FFFFFF', fontSize: 32, lineHeight: 36, fontWeight: '800', letterSpacing: -1 },
    description: { color: 'rgba(255,255,255,0.9)', fontSize: 15.5, lineHeight: 23 },
    buttons: { flexDirection: 'row', gap: 10, marginTop: 8 },
    button: { flex: 1 },
});
