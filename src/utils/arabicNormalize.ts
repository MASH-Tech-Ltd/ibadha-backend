/**
 * Strips Arabic diacritics (tashkeel) and normalizes Alef, Ya, and Ta Marbuta variants
 * strictly for search indexing and query matching — never for display text.
 */
export const normalizeArabicForSearch = (input: string): string => {
  return input
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "") // Tashkeel & Quranic annotation marks
    .replace(/[\u0622\u0623\u0625\u0671]/g, "\u0627") // Alef variants -> Alef
    .replace(/\u0649/g, "\u064A") // Alef Maksura -> Ya
    .replace(/\u0629/g, "\u0647") // Ta Marbuta -> Ha
    .replace(/\u0640/g, "") // Tatweel
    .trim();
};

export const isArabicQuery = (input: string): boolean => {
  return /[\u0600-\u06FF]/.test(input);
};
