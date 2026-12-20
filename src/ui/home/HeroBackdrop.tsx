import * as stylex from "@stylexjs/stylex";
import { lazy, Suspense } from "react";

import { useColorScheme } from "../useColorScheme";
import { useFirstInteraction } from "../useFirstInteraction";

import "../vendor/reactbits/Aurora.css";

// The shader and its WebGL setup are a separate chunk, fetched only once someone interacts.
const Aurora = lazy(() => import("../vendor/reactbits/Aurora"));

const MASK = "linear-gradient(to bottom, #000 0%, #000 40%, transparent 100%)";

// The accent at the strengths the shader settles at, as light-dark() pairs mirroring the theme's
// accent (#5e6ad2 / #7c87f3), so the static look follows the scheme without any script.
const glow = (light: number, dark: number) =>
	`light-dark(rgb(94 106 210 / ${light}), rgb(124 135 243 / ${dark}))`;

const styles = stylex.create({
	wrap: {
		position: "absolute",
		insetInline: 0,
		insetBlockStart: "-5rem",
		height: "36rem",
		zIndex: -1,
		overflow: "hidden",
		pointerEvents: "none",
		maskImage: MASK,
		WebkitMaskImage: MASK,
	},
	// What the page shows until the shader starts, and for good when it never does (reduced
	// motion, save-data, no WebGL, or a load nobody touches). It hands over to the shader with a
	// slow cross-fade.
	still: {
		position: "absolute",
		inset: 0,
		opacity: 1,
		transitionProperty: "opacity",
		transitionDuration: "2400ms",
		transitionDelay: "300ms",
		transitionTimingFunction: "ease-out",
		backgroundImage: `radial-gradient(34% 38% at 50% 14%, ${glow(0.3, 0.62)}, transparent), radial-gradient(75% 62% at 50% 10%, ${glow(0.16, 0.3)}, transparent), linear-gradient(to bottom, ${glow(0.1, 0.2)}, transparent 75%)`,
	},
	stillHidden: { opacity: 0 },
});

// One hue only (the accent), so the backdrop never adds a second colour.
const DARK = ["#2b3189", "#7c87f3", "#2b3189"];
const LIGHT = ["#c7ccfa", "#7c87f3", "#c7ccfa"];

/**
 * A calm aurora behind the home intro (React Bits "Aurora", WebGL2). Decorative only: the page
 * starts with a static accent gradient and the shader takes over after the first interaction. It
 * renders at reduced resolution (the effect is a soft blur), pauses off-screen, and is skipped
 * entirely for reduced motion and save-data.
 */
export default function HeroBackdrop() {
	const light = useColorScheme() === "light";
	const live = useFirstInteraction();
	return (
		<div aria-hidden="true" {...stylex.props(styles.wrap)}>
			<div {...stylex.props(styles.still, live && styles.stillHidden)} />
			{live ? (
				<Suspense fallback={null}>
					<Aurora
						colorStops={light ? LIGHT : DARK}
						amplitude={0.9}
						blend={0.65}
						speed={0.45}
						height={0.6}
						glow={0.5}
						brightness={light ? 1 : 0.85}
						opacity={light ? 0.6 : 0.85}
						lightMode={light}
						dpr={0.6}
					/>
				</Suspense>
			) : null}
		</div>
	);
}
