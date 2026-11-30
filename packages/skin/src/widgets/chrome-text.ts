import { Platform } from 'react-native';

/** How far the system text size may enlarge text in dense chrome (the guide grid, the player's
 * controls and menus), where fixed-size cells and bars cannot grow with it. Screen text uses the lower APP_FONT_CAP. */
export const CHROME_FONT_CAP = 1.5;

/** How far the system text size may enlarge any screen text on Android (DeX and tablets can set it high,
 * and the rows and pills the screens draw have fixed heights). Spread onto a Text; web and Apple are untouched. */
export const APP_FONT_CAP = 1.3;
export const APP_TEXT_SCALING: { maxFontSizeMultiplier?: number } = Platform.OS === 'android' ? { maxFontSizeMultiplier: APP_FONT_CAP } : {};
