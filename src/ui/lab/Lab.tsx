import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { colorVars, radiusVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Container } from "../Container";
import { useColorScheme } from "../useColorScheme";
import BorderGlow from "../vendor/reactbits/BorderGlow";
import DarkVeil from "../vendor/reactbits/DarkVeil";
import GlareHover from "../vendor/reactbits/GlareHover";
import Grainient from "../vendor/reactbits/Grainient";
import LightRays from "../vendor/reactbits/LightRays";

const styles = stylex.create({
	grid: {
		display: "grid",
		gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 360px), 1fr))",
		gap: spacingVars["--spacing-6"],
	},
	tile: { display: "flex", flexDirection: "column", gap: spacingVars["--spacing-2"] },
	stage: {
		position: "relative",
		height: "280px",
		overflow: "hidden",
		borderRadius: radiusVars["--radius-element"],
		borderWidth: "1px",
		borderStyle: "solid",
		borderColor: colorVars["--color-border"],
		backgroundColor: colorVars["--color-background-card"],
		display: "grid",
		placeItems: "center",
	},
	fill: { position: "absolute", inset: 0 },
	label: { position: "relative", zIndex: 1, fontWeight: 600, letterSpacing: "-0.02em" },
});

/** Mount the (WebGL) child only while its tile is near the viewport. */
function Lazy({ children }: { children: ReactNode }) {
	const ref = useRef<HTMLDivElement>(null);
	const [on, setOn] = useState(false);
	useEffect(() => {
		const el = ref.current;
		if (!el) {
			return;
		}
		const io = new IntersectionObserver(
			([e]) => {
				setOn(e.isIntersecting);
			},
			{
				rootMargin: "120px",
			},
		);
		io.observe(el);
		return () => {
			io.disconnect();
		};
	}, []);
	return (
		<div ref={ref} {...stylex.props(styles.fill)}>
			{on ? children : null}
		</div>
	);
}

function Tile({ name, note, children }: { name: string; note: string; children: ReactNode }) {
	return (
		<div {...stylex.props(styles.tile)}>
			<div {...stylex.props(styles.stage)}>{children}</div>
			<Text weight="medium">{name}</Text>
			<Text size="sm" color="secondary">
				{note}
			</Text>
		</div>
	);
}

// One hue (the accent) in every demo.
const ACCENT = { light: "#5e6ad2", dark: "#7c87f3" };

/** /lab: other React Bits effects, tuned to the single accent, for comparison. */
export default function Lab() {
	const light = useColorScheme() === "light";
	const accent = light ? ACCENT.light : ACCENT.dark;
	return (
		<Container width="wide">
			<div style={{ marginBlockEnd: "2rem" }}>
				<Heading level={1} type="display-2">
					Lab
				</Heading>
				<Text color="secondary">
					Candidates from React Bits, in the site&apos;s one accent. Not linked anywhere; pick what
					stays.
				</Text>
			</div>
			<div {...stylex.props(styles.grid)}>
				<Tile name="LightRays" note="WebGL. A hero backdrop alternative to Aurora.">
					<Lazy>
						<LightRays
							raysColor={accent}
							raysOrigin="top-center"
							lightMode={light}
							intensity={0.9}
							followMouse
							mouseInfluence={0.08}
						/>
					</Lazy>
				</Tile>
				<Tile name="Grainient" note="WebGL. Soft grainy gradient, more editorial.">
					<Lazy>
						<Grainient
							colors={light ? ["#e7e9fb", "#aab1f5", "#5e6ad2"] : ["#0b0c10", "#2b3189", "#7c87f3"]}
							lightMode={light}
							speed={0.5}
							grainAmount={0.12}
						/>
					</Lazy>
				</Tile>
				<Tile name="DarkVeil" note="WebGL. Moody veil, best in dark mode.">
					<Lazy>
						<DarkVeil color={accent} lightMode={light} speed={0.6} mouseInteraction />
					</Lazy>
				</Tile>
				<Tile name="BorderGlow" note="CSS. Edge glow that follows the pointer (a card variant).">
					<BorderGlow
						glowColor="235 60 65"
						backgroundColor="var(--color-background-card)"
						colors={["#5e6ad2", "#7c87f3", "#9aa3f7"]}
						borderRadius={14}
					>
						<span {...stylex.props(styles.label)} style={{ padding: "5rem 3rem" }}>
							Move near the edge
						</span>
					</BorderGlow>
				</Tile>
				<Tile name="GlareHover" note="CSS. A light streak across a card on hover.">
					<GlareHover
						width="70%"
						height="55%"
						background="var(--color-background-muted)"
						borderColor="var(--color-border)"
						borderRadius="12px"
						glareColor={accent}
						glareOpacity={0.35}
					>
						<span {...stylex.props(styles.label)}>Hover me</span>
					</GlareHover>
				</Tile>
			</div>
		</Container>
	);
}
