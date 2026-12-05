import { Tabs } from 'expo-router/tabs';

import { AppTabBar } from '@/components/app-tab-bar';
import { LandingProvider } from '@/lib/landing-data';
import { usePalette } from '@/lib/theme';

export default function TabsLayout() {
    const palette = usePalette();

    return (
        <LandingProvider>
            <Tabs
                tabBar={(props) => <AppTabBar {...props} />}
                screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: palette.surface } }}
            >
                <Tabs.Screen name="index" options={{ title: 'Home' }} />
                <Tabs.Screen name="explore" options={{ title: 'Explore' }} />
                <Tabs.Screen name="pass" options={{ title: 'Travel Pass' }} />
                <Tabs.Screen name="places" options={{ title: 'Places' }} />
                <Tabs.Screen name="tourist" options={{ title: 'Profile' }} />
            </Tabs>
        </LandingProvider>
    );
}
