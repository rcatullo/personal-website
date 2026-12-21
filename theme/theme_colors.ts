

import colors from './theme_colors.cjs';

export const themeColors = colors as Record<string, string>;
export type ThemeColor = keyof typeof colors;
