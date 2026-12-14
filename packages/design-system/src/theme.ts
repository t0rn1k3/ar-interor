import { Dimensions, Platform } from 'react-native';

export const COLORS = {
  background: '#F8F7F4',
  surface: '#FFFFFF',
  surfaceBorder: '#E8E6E1',
  primary: '#4A6B5D',
  textPrimary: '#1C1C1C',
  textSecondary: '#6E6D6A',
  backdrop: 'rgba(0, 0, 0, 0.5)',
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
} as const;

export const RADIUS = {
  small: 8,
  default: 12,
  large: 16,
} as const;

// The platform default (system) font is used everywhere, so only the weight
// varies. Made-up family names such as "SystemBold" are not valid fonts.
export const FONT_WEIGHT = {
  regular: '400',
  bold: '700',
} as const;

export const SHADOWS = {
  light: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  medium: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
  },
} as const;

export const DEVICE = {
  isAndroid: Platform.OS === 'android',
  isIOS: Platform.OS === 'ios',
  width: Dimensions.get('window').width,
  height: Dimensions.get('window').height,
};
