import * as stylex from "@stylexjs/stylex";
import { colorVars } from "@astryxdesign/core/theme/tokens.stylex";
import Aurora from "../vendor/reactbits/Aurora";
import { useColorScheme } from "../useColorScheme";

const MASK = "linear-gradient(to bottom, #000 0%, #000 40%, transparent 100%)";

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
		// Shown while the shader loads, and when WebGL is unavailable.
		backgroundImage: `radial-gradient(60% 55% at 50% 0%, color-mix(in srgb, ${colorVars["--color-accent"]} 16%, transparent), transparent)`,
	},
});

// One hue only (the accent), so the backdrop never adds a second colour.
const DARK = ["#2b3189", "#7c87f3", "#2b3189"];
const LIGHT = ["#c7ccfa", "#7c87f3", "#c7ccfa"];

/**
 * A calm aurora behind the home intro (React Bits "Aurora", WebGL2).
 * Decorative only: it pauses off-screen, stops with reduced motion, and the
 * page reads the same without it.
 */
export default function HeroBackdrop() {
	const light = useColorScheme() === "light";
	return (
		<div aria-hidden="true" {...stylex.props(styles.wrap)}>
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
			/>
		</div>
	);
}
