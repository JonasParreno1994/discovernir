import Ionicons from '@expo/vector-icons/Ionicons';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { useEffect, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { initials, type IconName } from '@/lib/icons';
import { deepGradient, usePalette } from '@/lib/theme';
import { useTouristSession } from '@/lib/tourist-session';

const tabs: Record<string, { label: string; icon: IconName; activeIcon: IconName }> = {
    index: { label: 'Home', icon: 'home-outline', activeIcon: 'home' },
    explore: { label: 'Explore', icon: 'search-outline', activeIcon: 'search' },
    pass: { label: 'Travel Pass', icon: 'qr-code-outline', activeIcon: 'qr-code' },
    places: { label: 'Places', icon: 'map-outline', activeIcon: 'map' },
    tourist: { label: 'Profile', icon: 'person-circle-outline', activeIcon: 'person-circle' },
};

/** Android lifts the window above the keyboard, so the bar hides while typing like it does in social apps. */
function useKeyboardOpen() {
    const [open, setOpen] = useState(false);

    useEffect(() => {
        if (Platform.OS !== 'android') return;
        const shown = Keyboard.addListener('keyboardDidShow', () => setOpen(true));
        const hidden = Keyboard.addListener('keyboardDidHide', () => setOpen(false));
        return () => {
            shown.remove();
            hidden.remove();
        };
    }, []);

    return open;
}

/** An icon-only bottom bar: outline icons that fill in when selected, with the travel pass in the middle. */
export function AppTabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
    const palette = usePalette();
    const { user } = useTouristSession();
    const keyboardOpen = useKeyboardOpen();

    if (keyboardOpen) return null;

    return (
        <View accessibilityRole="tablist" style={[
            styles.bar,
            { backgroundColor: palette.surface, borderColor: palette.border, paddingBottom: Math.max(insets.bottom, 8) },
        ]}>
            {state.routes.map((route, index) => {
                const tab = tabs[route.name];
                if (!tab) return null;
                const focused = index === state.index;

                function onPress() {
                    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                    if (!focused && !event.defaultPrevented) navigateToTab(route.key);
                }

                return (
                    <Pressable key={route.key} accessibilityRole="tab" accessibilityLabel={tab.label}
                        accessibilityState={{ selected: focused }} onPress={onPress}
                        onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
                        style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
                        {route.name === 'pass' ? (
                            <View style={[styles.pass, { backgroundImage: deepGradient }, focused && { borderColor: palette.text }]}>
                                <Ionicons name={focused ? tab.activeIcon : tab.icon} size={21} color="#FFFFFF" />
                            </View>
                        ) : route.name === 'tourist' && user ? (
                            <View style={[styles.avatarRing, { borderColor: focused ? palette.text : 'transparent' }]}>
                                <View style={[styles.avatar, { backgroundImage: deepGradient }]}>
                                    <Text style={styles.avatarText}>{initials(user.name)}</Text>
                                </View>
                            </View>
                        ) : (
                            <Ionicons name={focused ? tab.activeIcon : tab.icon} size={27} color={palette.text} />
                        )}
                    </Pressable>
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 6 },
    item: { flex: 1, height: 48, alignItems: 'center', justifyContent: 'center' },
    pressed: { opacity: 0.6, transform: [{ scale: 0.94 }] },
    pass: { width: 46, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
    avatarRing: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, padding: 1.5 },
    avatar: { flex: 1, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    avatarText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '800' },
});
