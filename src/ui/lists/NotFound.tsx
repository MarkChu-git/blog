import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { Container } from "../Container";

const styles = stylex.create({
	center: {
		display: "flex",
		flexDirection: "column",
		alignItems: "center",
		textAlign: "center",
		gap: spacingVars["--spacing-3"],
		paddingBlock: spacingVars["--spacing-12"],
	},
	action: { marginBlockStart: spacingVars["--spacing-3"] },
});

export function NotFound() {
	return (
		<Container>
			<div {...stylex.props(styles.center)}>
				<Heading level={1} type="display-1" color="secondary">
					404
				</Heading>
				<Text color="secondary">The page you&apos;re looking for doesn&apos;t exist.</Text>
				<div {...stylex.props(styles.action)}>
					<Button label="Go back home" href="/" />
				</div>
			</div>
		</Container>
	);
}
