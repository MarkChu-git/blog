import { Heading } from "@astryxdesign/core/Heading";

import { useColorScheme } from "../useColorScheme";
import ShinyText from "../vendor/reactbits/ShinyText";

// ShinyText parses colours in JS, so these are literal values mirroring the
// theme's text and accent tokens (see src/ui/theme/linear.ts).
const TEXT = { light: "#1b1b1f", dark: "#f7f8f8" };
const ACCENT = { light: "#5e6ad2", dark: "#9aa3f7" };

// What the server-rendered HTML paints before the island hydrates. The scheme is unknown on the
// server (it can come from the OS), so let CSS pick: without this a light-mode visitor would see
// near-white text on a white page until `client:idle` runs, and for good without JavaScript.
const SSR_FILL = `light-dark(${TEXT.light}, ${TEXT.dark})`;

/**
 * The site owner's name as the home <h1>, with a slow accent sheen that passes through it every few
 * seconds (React Bits "ShinyText"). The sheen is the only thing that moves here; reduced motion
 * renders it static.
 */
export default function ShinyName({ name }: { name: string }) {
	const scheme = useColorScheme();
	return (
		<Heading level={1} type="display-2">
			<ShinyText
				text={name}
				color={TEXT[scheme]}
				shineColor={ACCENT[scheme]}
				speed={2.4}
				delay={5}
				angle={105}
				shineWidth={34}
				softness={0.9}
				easing="smooth"
				style={{ backgroundImage: `linear-gradient(${SSR_FILL}, ${SSR_FILL})` }}
			/>
		</Heading>
	);
}
