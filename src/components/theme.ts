import { useColorScheme } from 'react-native';

const palettes = {
  light: {
    bg: '#F4F4F1',
    card: '#FFFFFF',
    text: '#111111',
    muted: '#6B6B66',
    border: '#E2E2DC',
    accent: '#1F6F5C',
    accentText: '#FFFFFF',
    danger: '#B3261E',
    chip: '#E6F0EC',
  },
  dark: {
    bg: '#0E0F0E',
    card: '#1A1B1A',
    text: '#F2F2EE',
    muted: '#9A9A94',
    border: '#2A2B29',
    accent: '#3FB68F',
    accentText: '#0E0F0E',
    danger: '#F2766B',
    chip: '#1F2E28',
  },
};

export type Palette = typeof palettes.light;

export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? palettes.dark : palettes.light;
}
