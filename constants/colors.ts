export const Colors = {
  primary: '#04a3a0',
  black: '#111111',
  white: '#FFFFFF',
  grayDark: '#2D2D2D',
  grayMid: '#64748B',
  grayLight: '#F1F5F9',
} as const;

export type ColorKey = keyof typeof Colors;
