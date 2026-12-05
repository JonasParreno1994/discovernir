import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { usePalette } from '@/lib/theme';
import { EnterpriseSessionProvider } from '@/lib/enterprise-session';
import { TouristSessionProvider } from '@/lib/tourist-session';

// Deep links into a detail screen still open on top of the tabs, so Back returns to them.
export const unstable_settings = { anchor: '(tabs)' };

export default function RootLayout() {
    const palette = usePalette();

    return (
        <TouristSessionProvider>
            <EnterpriseSessionProvider>
            <StatusBar style="auto" />
            <Stack
                screenOptions={{
                    headerStyle: { backgroundColor: palette.surface },
                    headerTintColor: palette.text,
                    headerTitleStyle: { fontWeight: '700' },
                    headerShadowVisible: false,
                    headerBackButtonDisplayMode: 'minimal',
                    contentStyle: { backgroundColor: palette.background },
                }}
            >
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen name="listing/[kind]/[slug]" options={{ title: '' }} />
                <Stack.Screen name="tourist/login" options={{ title: 'Sign In' }} />
                <Stack.Screen name="tourist/register" options={{ title: 'Create Account' }} />
                <Stack.Screen name="tourist/forgot-password" options={{ title: 'Forgot Password' }} />
                <Stack.Screen name="tourist/reset-password" options={{ title: 'Reset Password' }} />
                <Stack.Screen name="enterprise" options={{ title: 'Tourism Enterprise' }} />
                <Stack.Screen name="enterprise/workspace" options={{ title: 'Enterprise Workspace' }} />
                <Stack.Screen name="enterprise/catalog" options={{ title: 'Property Listings' }} />
                <Stack.Screen name="enterprise/login" options={{ title: 'Enterprise Sign In' }} />
                <Stack.Screen name="enterprise/register" options={{ title: 'Enterprise Registration' }} />
                <Stack.Screen name="enterprise/apply" options={{ title: 'Register an Establishment' }} />
                <Stack.Screen name="enterprise/application/[reference]" options={{ title: 'Enterprise Application' }} />
                <Stack.Screen name="enterprise/forgot-password" options={{ title: 'Forgot Password' }} />
                <Stack.Screen name="enterprise/reset-password" options={{ title: 'Reset Password' }} />
            </Stack>
            </EnterpriseSessionProvider>
        </TouristSessionProvider>
    );
}
