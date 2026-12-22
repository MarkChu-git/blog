import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import * as stylex from "@stylexjs/stylex";

import { DEFAULT_LOCALE, localePath, type Locale } from "../../i18n/locale";
import { pageStrings } from "../../i18n/page";
import { Container } from "../Container";
import { Wall } from "../home/Wall";
import { missingWall, ZERO } from "../keys";

const styles = stylex.create({
	page: {
		display: "grid",
		gap: spacingVars["--spacing-10"],
		paddingBlock: spacingVars["--spacing-10"],
	},
	words: {
		display: "flex",
		flexDirection: "column",
		alignItems: "center",
		textAlign: "center",
		gap: spacingVars["--spacing-6"],
	},
});

/** 404 in the keys of the wall, with the cat as its zero. */
export function NotFound({ locale = DEFAULT_LOCALE }: { locale?: Locale }) {
	const t = pageStrings[locale].notFound;
	return (
		<Container>
			<div {...stylex.props(styles.page)}>
				<VisuallyHidden as="h1">404</VisuallyHidden>
				{/* The two fours and the cat are 14 cells wide. */}
				<Wall keys={missingWall("404")} seat={ZERO} fit={15} />
				<div {...stylex.props(styles.words)}>
					<Text type="large" color="secondary">
						{t.text}
					</Text>
					<Button label={t.home} href={localePath(locale, "/")} />
				</div>
			</div>
		</Container>
	);
}
