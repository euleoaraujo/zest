import { Platform } from 'react-native';

export const typography = {
  fontFamily: Platform.select({
    ios: 'SFProDisplay-Medium',
    android: 'SFPro-Medium',
    default: 'SFPro-Medium',
  }) as string,
  regular: Platform.select({
    ios: 'SFProDisplay-Regular',
    android: 'SFPro-Regular',
    default: 'SFPro-Regular',
  }) as string,
  medium: Platform.select({
    ios: 'SFProDisplay-Medium',
    android: 'SFPro-Medium',
    default: 'SFPro-Medium',
  }) as string,
  bold: Platform.select({
    ios: 'SFProDisplay-Bold',
    android: 'SFPro-Bold',
    default: 'SFPro-Bold',
  }) as string,
};
