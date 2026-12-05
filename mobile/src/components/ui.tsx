import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import {
    Modal, Pressable, type StyleProp, StyleSheet, Text, View, type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { assetUrl, type LandingDisplay } from '@/lib/api';
import type { IconName } from '@/lib/icons';
import { brandGradient, deepGradient, usePalette } from '@/lib/theme';

type LogoSize = 'standard' | 'large' | 'extra-large';
const logoHeights: Record<LogoSize, number> = { standard: 30, large: 36, 'extra-large': 42 };

/** The website logo and name, sized for a phone app bar. */
export function Brand({ display }: { display?: LandingDisplay | null }) {
    const palette = usePalette();
    const siteName = display?.content.site_name || 'Discover NIR';
    const logo = assetUrl(display?.logo_url);
    const logoHeight = logoHeights[display?.content.header_logo_size ?? 'standard'];

    return (
        <View accessible accessibilityRole="header" accessibilityLabel={siteName} style={styles.brand}>
            {logo ? (
                <Image source={logo} contentFit="contain" style={{ height: logoHeight, width: logoHeight }} />
            ) : (
                <View style={[styles.brandMark, { backgroundImage: deepGradient }]}>
                    <Ionicons name="compass" size={20} color="#FFFFFF" />
                </View>
            )}
            <Text numberOfLines={1} style={[styles.brandName, { color: palette.text }]}>{siteName}</Text>
        </View>
    );
}

/** A top app bar in the style of social apps: a title or brand on the left, icon actions on the right. */
export function ScreenHeader({ title, left, actions }: { title?: string; left?: ReactNode; actions?: ReactNode }) {
    const palette = usePalette();

    return (
        <SafeAreaView edges={['top', 'left', 'right']} style={{ backgroundColor: palette.surface }}>
            <View style={styles.header}>
                <View style={styles.headerLeft}>
                    {left ?? <Text accessibilityRole="header" numberOfLines={1} style={[styles.headerTitle, { color: palette.text }]}>{title}</Text>}
                </View>
                {actions && <View style={styles.headerActions}>{actions}</View>}
            </View>
        </SafeAreaView>
    );
}

export function IconButton({ icon, label, onPress, color, size = 25, disabled = false }: {
    icon: IconName;
    label: string;
    onPress: () => void;
    color?: string;
    size?: number;
    disabled?: boolean;
}) {
    const palette = usePalette();

    return (
        <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }}
            disabled={disabled} hitSlop={4} onPress={onPress}
            style={({ pressed }) => [styles.iconButton, (pressed || disabled) && styles.pressed]}>
            <Ionicons name={icon} size={size} color={color ?? palette.text} />
        </Pressable>
    );
}

/** A pill-shaped filter chip. */
export function Chip({ label, selected = false, icon, onPress, trailingIcon }: {
    label: string;
    selected?: boolean;
    icon?: IconName;
    trailingIcon?: IconName;
    onPress: () => void;
}) {
    const palette = usePalette();
    const color = selected ? palette.surface : palette.text;

    return (
        <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress}
            style={({ pressed }) => [
                styles.chip,
                { backgroundColor: selected ? palette.text : palette.surface, borderColor: selected ? palette.text : palette.border },
                pressed && styles.pressed,
            ]}>
            {icon && <Ionicons name={icon} size={15} color={color} />}
            <Text numberOfLines={1} style={[styles.chipLabel, { color }]}>{label}</Text>
            {trailingIcon && <Ionicons name={trailingIcon} size={14} color={color} />}
        </Pressable>
    );
}

export function Button({ label, onPress, variant = 'primary', icon, disabled = false, style }: {
    label: string;
    onPress: () => void;
    variant?: 'primary' | 'secondary' | 'light' | 'ghost';
    icon?: IconName;
    disabled?: boolean;
    style?: StyleProp<ViewStyle>;
}) {
    const palette = usePalette();
    const look = {
        primary: { backgroundColor: palette.brand, borderColor: palette.brand, color: palette.onBrand },
        secondary: { backgroundColor: palette.chip, borderColor: palette.chip, color: palette.text },
        light: { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF', color: '#13201A' },
        ghost: { backgroundColor: 'transparent', borderColor: 'rgba(255,255,255,0.7)', color: '#FFFFFF' },
    }[variant];

    return (
        <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
            style={({ pressed }) => [
                styles.button, { backgroundColor: look.backgroundColor, borderColor: look.borderColor },
                (pressed || disabled) && styles.pressed, style,
            ]}>
            {icon && <Ionicons name={icon} size={18} color={look.color} />}
            <Text numberOfLines={1} style={[styles.buttonLabel, { color: look.color }]}>{label}</Text>
        </Pressable>
    );
}

/** A circular picture or icon with an optional story-style gradient ring. */
export function RingAvatar({ size, image, icon, text, ring = 'gradient' }: {
    size: number;
    image?: string;
    icon?: IconName;
    text?: string;
    ring?: 'gradient' | 'muted' | 'none';
}) {
    const palette = usePalette();
    const border = ring === 'none' ? 0 : size > 50 ? 3 : 2;
    const gap = ring === 'none' ? 0 : size > 50 ? 3 : 2;
    const inner = size - (border + gap) * 2;

    return (
        <View style={[
            styles.ring,
            { width: size, height: size, borderRadius: size / 2, padding: border },
            ring === 'gradient' && { backgroundImage: brandGradient },
            ring === 'muted' && { backgroundColor: palette.border },
        ]}>
            <View style={[styles.ringGap, { borderRadius: size / 2, padding: gap, backgroundColor: palette.surface }]}>
                <View style={[styles.avatar, { width: inner, height: inner, borderRadius: inner / 2, backgroundColor: palette.chip }]}>
                    {image ? <Image source={image} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} /> : icon ? (
                        <Ionicons name={icon} size={inner * 0.46} color={palette.brand} />
                    ) : (
                        <Text style={{ color: palette.brand, fontWeight: '800', fontSize: inner * 0.36 }}>{text}</Text>
                    )}
                </View>
            </View>
        </View>
    );
}

/** Instagram-style text tabs with an underline under the selected one. */
export function UnderlineTabs<T extends string>({ tabs, value, onChange }: {
    tabs: { id: T; label: string; icon?: IconName }[];
    value: T;
    onChange: (id: T) => void;
}) {
    const palette = usePalette();

    return (
        <View accessibilityRole="tablist" style={[styles.tabs, { borderColor: palette.border }]}>
            {tabs.map((tab) => {
                const selected = tab.id === value;
                const color = selected ? palette.text : palette.textMuted;
                return (
                    <Pressable key={tab.id} accessibilityRole="tab" accessibilityLabel={tab.label}
                        accessibilityState={{ selected }} onPress={() => onChange(tab.id)}
                        style={[styles.tab, selected && { borderColor: palette.text }]}>
                        {tab.icon ? <Ionicons name={tab.icon} size={23} color={color} /> : (
                            <Text numberOfLines={2} style={[styles.tabLabel, { color }]}>{tab.label}</Text>
                        )}
                    </Pressable>
                );
            })}
        </View>
    );
}

/** A bottom sheet with a grab handle, closed by tapping outside it. */
export function Sheet({ visible, onClose, title, children, tall = false }: {
    visible: boolean;
    onClose: () => void;
    title?: string;
    children: ReactNode;
    tall?: boolean;
}) {
    const palette = usePalette();
    const insets = useSafeAreaInsets();

    return (
        <Modal visible={visible} transparent animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
            <View style={styles.sheetRoot}>
                <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.backdrop} />
                <View style={[
                    styles.sheet,
                    { backgroundColor: palette.surface, paddingBottom: Math.max(insets.bottom, 12) },
                    tall && { height: '88%' },
                ]}>
                    <View style={[styles.handle, { backgroundColor: palette.border }]} />
                    {title && <Text accessibilityRole="header" style={[styles.sheetTitle, { color: palette.text }]}>{title}</Text>}
                    {children}
                </View>
            </View>
        </Modal>
    );
}

export function SheetRow({ icon, label, onPress, danger = false, disabled = false }: {
    icon: IconName;
    label: string;
    onPress: () => void;
    danger?: boolean;
    disabled?: boolean;
}) {
    const palette = usePalette();
    const color = danger ? palette.danger : palette.text;

    return (
        <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
            style={({ pressed }) => [styles.sheetRow, (pressed || disabled) && styles.pressed]}>
            <Ionicons name={icon} size={24} color={color} />
            <Text style={[styles.sheetRowLabel, { color }]}>{label}</Text>
        </Pressable>
    );
}

export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
    const palette = usePalette();
    return <View aria-hidden style={[{ backgroundColor: palette.skeleton }, style]} />;
}

const styles = StyleSheet.create({
    pressed: { opacity: 0.55 },
    brand: { flexDirection: 'row', alignItems: 'center', gap: 9, minWidth: 0, flexShrink: 1 },
    brandMark: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    brandName: { fontSize: 22, fontWeight: '800', letterSpacing: -0.6, flexShrink: 1 },
    header: { height: 54, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 6, gap: 4 },
    headerLeft: { flex: 1, minWidth: 0, justifyContent: 'center' },
    headerTitle: { fontSize: 24, fontWeight: '800', letterSpacing: -0.6 },
    headerActions: { flexDirection: 'row', alignItems: 'center' },
    iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    chip: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1 },
    chipLabel: { fontSize: 14, fontWeight: '600', maxWidth: 190 },
    button: { minHeight: 44, borderRadius: 12, borderWidth: 1, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
    buttonLabel: { fontSize: 15, fontWeight: '700', flexShrink: 1 },
    ring: { alignItems: 'center', justifyContent: 'center' },
    ringGap: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
    avatar: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    tabs: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth },
    tab: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, borderBottomWidth: 1.5, borderColor: 'transparent' },
    tabLabel: { fontSize: 14, fontWeight: '700', textAlign: 'center' },
    sheetRoot: { flex: 1, justifyContent: 'flex-end' },
    backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.45)' },
    sheet: { borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingTop: 8, maxHeight: '92%' },
    handle: { alignSelf: 'center', width: 38, height: 5, borderRadius: 3, marginBottom: 8 },
    sheetTitle: { fontSize: 17, fontWeight: '800', textAlign: 'center', paddingBottom: 10 },
    sheetRow: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20 },
    sheetRowLabel: { fontSize: 16, fontWeight: '500' },
});
