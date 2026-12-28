import type { CompiledStyles, StyleXArray } from "@stylexjs/stylex";
import * as stylex from "@stylexjs/stylex";

/** What an element wears: styles, and lists of them. */
export type Wear = StyleXArray<CompiledStyles | false | null | undefined>;

/** The class of some styles, for an element of an Astro component. Later ones come over earlier. */
export const x = (...styles: Wear[]): string | undefined => stylex.attrs(...styles).class;
