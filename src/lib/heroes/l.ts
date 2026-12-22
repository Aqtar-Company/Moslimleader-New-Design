import type { L } from './types';
/** A text in both languages, short to write: l('عربي', 'English'). */
export const l = (ar: string, en: string): L => ({ ar, en });
