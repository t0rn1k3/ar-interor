import { Dimensions, Platform } from 'react-native';

export const COLORS = {
  background: '#F8F7F4',
  surface: '#FFFFFF',
  surfaceBorder: '#E8E6E1',
  primary: '#4A6B5D',
  textPrimary: '#1C1C1C',
  textSecondary: '#6E6D6A',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
};

export const RADIUS = {
  small: 8,
  default: 12,
  large: 16,
};

export const FONTS = {
  regular: 'System',
  bold: 'SystemBold',
};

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
};

export const DEVICE = {
  isAndroid: Platform.OS === 'android',
  isIOS: Platform.OS === 'ios',
  width: Dimensions.get('window').width,
  height: Dimensions.get('window').height,
};