/** Entries of Pages that hold the words of a list or of the home page, and lead there. */
const WORDS = new Set(["home", "posts", "notes", "series", "docs"]);

export const isPageOfItsOwn = (slug?: string | null): boolean => !WORDS.has(slug ?? "");
