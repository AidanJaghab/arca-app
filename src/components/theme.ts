import { useColorScheme } from 'react-native';

const palettes = {
  light: {
    bg: '#F2F2F7',
    card: '#FFFFFF',
    text: '#000000',
    muted: '#8E8E93',
    border: '#E5E5EA',
    accent: '#007AFF',
    accentText: '#FFFFFF',
    danger: '#FF3B30',
    chip: '#E5F0FF',
    shadow: 'rgba(0, 0, 0, 0)',
    ring1: '#0A5BFF',
    ring2: '#3FA2FF',
    ring3: '#7FD0FF',
    ringTrack: '#E3E8F0',
    segTrack: '#EEEEEF',
    segOn: '#FFFFFF',
  },
  dark: {
    bg: '#000000',
    card: '#1C1C1E',
    text: '#FFFFFF',
    muted: '#8E8E93',
    border: '#2C2C2E',
    accent: '#0A84FF',
    accentText: '#FFFFFF',
    danger: '#FF453A',
    chip: '#0A2540',
    shadow: 'rgba(0, 0, 0, 0)',
    ring1: '#2F7BFF',
    ring2: '#5AB4FF',
    ring3: '#9BDCFF',
    ringTrack: '#16202E',
    segTrack: '#2C2C2E',
    segOn: '#636366',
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
