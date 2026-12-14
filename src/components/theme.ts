import { useColorScheme } from 'react-native';

const palettes = {
  light: {
    bg: '#FFFFFF',
    card: '#F2F4F7',
    text: '#0F172A',
    muted: '#64748B',
    border: '#E2E8F0',
    accent: '#2563EB',
    accentText: '#FFFFFF',
    danger: '#DC2626',
    chip: '#E8F0FE',
  },
  dark: {
    bg: '#0B0F14',
    card: '#161B22',
    text: '#F1F5F9',
    muted: '#94A3B8',
    border: '#263040',
    accent: '#3B82F6',
    accentText: '#FFFFFF',
    danger: '#F87171',
    chip: '#16243A',
  },
};

export type Palette = typeof palettes.light;

export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? palettes.dark : palettes.light;
}
