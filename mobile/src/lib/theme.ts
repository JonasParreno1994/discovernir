import { useColorScheme } from 'react-native';

// Brand colours follow the Discover NIR website: forest green with a sunset orange accent.
const palettes = {
    light: {
        brand: '#20663F',
        onBrand: '#FFFFFF',
        accent: '#C94F07',
        onAccent: '#FFFFFF',
        background: '#F4F6F3',
        surface: '#FFFFFF',
        text: '#13201A',
        textMuted: '#5E6A64',
        border: '#E1E6E2',
        chip: '#EAF3EC',
        skeleton: '#ECF0ED',
        danger: '#B42318',
    },
    dark: {
        brand: '#6FCF97',
        onBrand: '#05240F',
        accent: '#FF8A3D',
        onAccent: '#2A1200',
        background: '#000000',
        surface: '#0E1412',
        text: '#EEF3F0',
        textMuted: '#9AA8A2',
        border: '#25302C',
        chip: '#1A2A22',
        skeleton: '#1B2420',
        danger: '#F97066',
    },
} as const;

export type Palette = (typeof palettes)['light'] | (typeof palettes)['dark'];

/** Story-ring style gradient that blends the website's orange, gold, and green. Decorative only. */
export const brandGradient = 'linear-gradient(45deg, #F9A825 0%, #F97316 40%, #C94F07 60%, #20663F 100%)';
/** A darker green-to-orange gradient that keeps white text and icons readable. */
export const deepGradient = 'linear-gradient(135deg, #0D2C1B 0%, #20663F 55%, #C94F07 100%)';
/** Darkens the bottom of a photo so white text over it stays readable. */
export const photoScrim = 'linear-gradient(180deg, rgba(0,0,0,0) 35%, rgba(0,0,0,0.78) 100%)';

export function usePalette(): Palette {
    return useColorScheme() === 'dark' ? palettes.dark : palettes.light;
}
