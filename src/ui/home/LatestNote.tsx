import { Link } from "@astryxdesign/core/Link";
import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import type { Locale } from "../../i18n/locale";
import { DateLabel } from "../DateLabel";

const styles = stylex.create({
	note: {
		display: "flex",
		flexDirection: "column",
		alignItems: "flex-start",
		gap: spacingVars["--spacing-5"],
		maxWidth: "54rem",
	},
	// Title and text in one size, told apart by their ink: one thing to read, not a card.
	size: {
		fontSize: "calc(var(--title-scale) * clamp(1.375rem, 1.2rem + 0.75vw, 1.875rem))",
		lineHeight: 1.45,
		letterSpacing: "calc(var(--tracking) * -0.02em)",
	},
	title: { margin: 0, fontWeight: 510 },
	text: {
		margin: 0,
		fontWeight: 400,
		textWrap: "pretty",
		// A note is short. One that is not can be read on its page.
		display: "-webkit-box",
		WebkitBoxOrient: "vertical",
		WebkitLineClamp: 8,
		overflow: "hidden",
	},
	under: { color: colorVars["--color-text-secondary"] },
});

export interface Note {
	/** Its place among the notes. */
	href: string;
	title?: string | null;
	text: string;
	date?: Date | null;
}

/** The newest note, set large. The others are one click away. */
export function LatestNote({ note, locale }: { note: Note; locale?: Locale }) {
	return (
		<div data-reveal {...stylex.props(styles.note)}>
			<div>
				{note.title ? <h3 {...stylex.props(styles.size, styles.title)}>{note.title}</h3> : null}
				{note.text ? (
					<p {...stylex.props(styles.size, styles.text, !!note.title && styles.under)}>
						{note.text}
					</p>
				) : null}
			</div>
			{note.date ? (
				<Link href={note.href} color="secondary">
					<DateLabel date={note.date} locale={locale} />
				</Link>
			) : null}
		</div>
	);
}
