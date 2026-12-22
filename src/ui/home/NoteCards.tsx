import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import type { Locale } from "../../i18n/locale";
import { DateLabel } from "../DateLabel";
import { Glow } from "../Glow";

const WIDE = "@media (min-width: 800px)";

const styles = stylex.create({
	// One panel, divided by hairlines: the 1px gaps show the line colour behind the cards.
	list: {
		listStyle: "none",
		margin: 0,
		padding: 0,
		display: "grid",
		gridTemplateColumns: {
			default: "minmax(0, 1fr)",
			[WIDE]: "repeat(3, minmax(0, 1fr))",
		},
		gap: "1px",
		overflow: "hidden",
		borderRadius: "13px",
		backgroundColor: colorVars["--color-border"],
	},
	card: {
		display: "flex",
		flexDirection: "column",
		justifyContent: "space-between",
		gap: spacingVars["--spacing-8"],
		minHeight: { default: 0, [WIDE]: "15rem" },
		boxSizing: "border-box",
		padding: spacingVars["--spacing-6"],
		backgroundColor: colorVars["--color-background-card"],
	},
	title: {
		margin: 0,
		marginBlockEnd: spacingVars["--spacing-2"],
		fontSize: "1.0625rem",
		lineHeight: 1.35,
		fontWeight: 570,
		letterSpacing: "calc(var(--tracking) * -0.014em)",
		textWrap: "balance",
	},
	text: {
		margin: 0,
		fontSize: "0.9375rem",
		lineHeight: 1.6,
		color: colorVars["--color-text-secondary"],
		textWrap: "pretty",
	},
	// A note without a title is its own title.
	alone: {
		fontSize: "1.0625rem",
		fontWeight: 450,
		lineHeight: 1.5,
		letterSpacing: "calc(var(--tracking) * -0.012em)",
		color: colorVars["--color-text-primary"],
	},
});

export interface Note {
	id: string;
	title?: string | null;
	text: string;
	date?: Date | null;
}

/** Short notes side by side: optional title, first paragraph, date. Not linked. */
export function NoteCards({ notes, locale }: { notes: Note[]; locale?: Locale }) {
	return (
		<div data-reveal>
			<Glow>
				<ul {...stylex.props(styles.list)}>
					{notes.map((n) => (
						<li key={n.id} {...stylex.props(styles.card)}>
							<div>
								{n.title ? <h3 {...stylex.props(styles.title)}>{n.title}</h3> : null}
								{n.text ? (
									<p {...stylex.props(styles.text, !n.title && styles.alone)}>{n.text}</p>
								) : null}
							</div>
							<DateLabel date={n.date} locale={locale} />
						</li>
					))}
				</ul>
			</Glow>
		</div>
	);
}
