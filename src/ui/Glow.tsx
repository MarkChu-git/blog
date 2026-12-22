import type { ReactNode } from "react";

import BorderGlow from "./vendor/reactbits/BorderGlow";

/**
 * A panel whose border lights up under the pointer: React Bits' Border Glow, in its own colours.
 * Only the surface is the site's. The pages are static, so the component's own handler never runs:
 * src/scripts/motion.ts tells it where the pointer is. What the theme changes is in global.css,
 * "Border glow".
 */
export function Glow({
	surface = "var(--color-background-card)",
	children,
}: {
	surface?: string;
	children: ReactNode;
}) {
	return (
		<BorderGlow backgroundColor={surface} borderRadius={14}>
			{children}
		</BorderGlow>
	);
}
