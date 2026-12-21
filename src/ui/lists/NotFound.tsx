import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { Cat } from "../Cat";
import { Container } from "../Container";

const styles = stylex.create({
	center: {
		display: "flex",
		flexDirection: "column",
		alignItems: "center",
		textAlign: "center",
		gap: spacingVars["--spacing-6"],
		paddingBlock: spacingVars["--spacing-10"],
	},
	code: {
		margin: 0,
		display: "flex",
		alignItems: "center",
		gap: "0.04em",
		fontFamily: "var(--font-family-heading)",
		fontSize: "clamp(8rem, 30vw, 22rem)",
		fontWeight: 600,
		lineHeight: 0.9,
		letterSpacing: "-0.05em",
	},
});

/** 404, with the cat as its zero. */
export function NotFound() {
	return (
		<Container>
			<div {...stylex.props(styles.center)}>
				<h1 aria-label="404" {...stylex.props(styles.code)}>
					<span aria-hidden="true">4</span>
					<Cat size="0.62em" toy />
					<span aria-hidden="true">4</span>
				</h1>
				<Text type="large" color="secondary">
					The page you&apos;re looking for doesn&apos;t exist.
				</Text>
				<Button label="Go back home" href="/" />
			</div>
		</Container>
	);
}
