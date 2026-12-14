import { useColorScheme } from 'react-native';

const palettes = {
  light: {
    bg: '#F5F7FA',
    card: '#FFFFFF',
    text: '#0B1324',
    muted: '#64748B',
    border: '#E4E8EF',
    accent: '#2563EB',
    accentText: '#FFFFFF',
    danger: '#DC2626',
    chip: '#EAF1FE',
    shadow: 'rgba(15, 23, 42, 0.06)',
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
    shadow: 'rgba(0, 0, 0, 0)',
  },
};

export type Palette = typeof palettes.light;

export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? palettes.dark : palettes.light;
}

export function lift(c: Palette) {
  return {
    shadowColor: '#0F172A',
    shadowOpacity: c.shadow === 'rgba(0, 0, 0, 0)' ? 0 : 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: c.shadow === 'rgba(0, 0, 0, 0)' ? 0 : 2,
  };
}
