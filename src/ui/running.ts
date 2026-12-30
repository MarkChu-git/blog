import type { CSSProperties } from "react";

/**
 * Lines of running text, for a `Text` with more than a few words: its own `textWrap="pretty"` knows
 * no language, and Chinese is broken differently (`--running-wrap` in global.css).
 */
export const running: CSSProperties = { textWrap: "var(--running-wrap)" };
