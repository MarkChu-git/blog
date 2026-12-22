import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { CSSProperties } from "react";

import { DEFAULT_LOCALE, type Locale } from "../../i18n/locale";
import { DateLabel } from "../DateLabel";
import { formatDateShort } from "../format";
import { wordsOf } from "../words";

/** Marks between one thought and the next, and the room they take. */
const MARKS = 12;
const STEP = "8.25rem";

const styles = stylex.create({
	view: {
		containerType: "inline-size",
		maxWidth: "52rem",
		marginInline: "auto",
		overflowX: "auto",
		overflowY: "hidden",
		overscrollBehaviorX: "contain",
		scrollbarWidth: "none",
	},
	track: {
		display: "grid",
		width: `calc(100cqw + var(--last) * ${STEP})`,
		rowGap: { default: spacingVars["--spacing-8"], "@media (min-width: 800px)": "3rem" },
	},
	// The thoughts stay where they are, on top of each other, while the ring goes by below.
	stage: {
		display: "grid",
		alignItems: "center",
		position: "sticky",
		insetInlineStart: 0,
		width: "100cqw",
	},
	thought: {
		gridArea: "1 / 1",
		margin: 0,
		textAlign: "center",
		textWrap: "balance",
		fontSize: "calc(var(--title-scale) * clamp(1.5rem, 1.2rem + 1.3vw, 2.125rem))",
		lineHeight: 1.45,
		letterSpacing: "calc(var(--tracking) * -0.022em)",
		// A thought is short. One that is not can be read on its page.
		display: "-webkit-box",
		WebkitBoxOrient: "vertical",
		WebkitLineClamp: 8,
		overflow: "hidden",
		// Room for the blur, which the clamp would cut off.
		padding: "0.5em",
	},
	ring: {
		gridArea: "2 / 1",
		position: "relative",
		height: "4rem",
		marginInline: "50cqw",
	},
	mark: {
		position: "absolute",
		insetBlockStart: "1.125rem",
		width: "1px",
		height: "0.5rem",
		backgroundColor: colorVars["--color-text-disabled"],
	},
	major: { height: "0.875rem", backgroundColor: colorVars["--color-text-primary"] },
	stop: {
		position: "absolute",
		insetBlockStart: 0,
		display: "grid",
		placeItems: "end center",
		width: STEP,
		height: "100%",
		marginInlineStart: `calc(${STEP} / -2)`,
		scrollSnapAlign: "center",
	},
	// The one line that stands still: what is under it is in focus.
	index: {
		gridArea: "2 / 1",
		position: "sticky",
		insetInlineStart: "calc(50cqw - 0.75rem)",
		zIndex: 1,
		width: "1.5rem",
		height: "2.25rem",
		borderRadius: "0.375rem",
		pointerEvents: "none",
		"::before": {
			content: "''",
			position: "absolute",
			insetInlineStart: "calc(50% - 1px)",
			insetBlockStart: 0,
			width: "2px",
			height: "2rem",
			borderRadius: "1px",
			backgroundColor: colorVars["--color-accent"],
		},
	},
	alone: { display: "grid", justifyItems: "center", gap: spacingVars["--spacing-5"] },
});

export interface Thought {
	id: string;
	text: string;
	date?: Date | null;
}

const vars = (values: Record<`--${string}`, number>) => values as CSSProperties;

function Words({ thought, i, locale }: { thought: Thought; i: number; locale: Locale }) {
	const words = wordsOf(thought.text, locale);
	return (
		<p data-thought style={vars({ "--i": i })} {...stylex.props(styles.thought)}>
			{words.map((word, at) => (
				// oxlint-disable-next-line react/no-array-index-key -- a word has no other name, and nothing moves
				<span key={at} style={vars({ "--s": Number((at / words.length).toFixed(3)) })}>
					{word}
				</span>
			))}
		</p>
	);
}

/**
 * The newest thoughts, one at a time, over a ring like the one that focuses a lens. Turning it
 * takes one thought out of focus word by word and brings the next one in. The ring is a plain
 * scroller, so a finger, a trackpad and the platform's own momentum turn it; how sharp each word is
 * follows from how far it is scrolled (global.css, "Thoughts"). `src/scripts/focus.ts` adds the
 * mouse and the keys when somebody comes near.
 */
export function Thoughts({
	thoughts,
	label,
	locale = DEFAULT_LOCALE,
}: {
	thoughts: Thought[];
	/** What the ring turns, for who cannot see it. */
	label: string;
	locale?: Locale;
}) {
	const first = thoughts.at(0);
	if (!first) {
		return null;
	}
	const last = thoughts.length - 1;
	if (last === 0) {
		return (
			<div data-reveal {...stylex.props(styles.alone)}>
				<p {...stylex.props(styles.thought)}>{first.text}</p>
				<DateLabel date={first.date} locale={locale} />
			</div>
		);
	}
	return (
		<div data-focus style={vars({ "--last": last })} {...stylex.props(styles.view)}>
			<div {...stylex.props(styles.track)}>
				<div {...stylex.props(styles.stage)}>
					{thoughts.map((thought, i) => (
						<Words key={thought.id} thought={thought} i={i} locale={locale} />
					))}
				</div>
				<div aria-hidden="true" data-ring {...stylex.props(styles.ring)}>
					{Array.from({ length: last * MARKS + 1 }, (_, i) => (
						<i
							key={i}
							data-mark-at
							style={{ insetInlineStart: `calc(${i} * ${STEP} / ${MARKS})` }}
							{...stylex.props(styles.mark, i % MARKS === 0 && styles.major)}
						/>
					))}
					{thoughts.map((thought, i) => (
						<span
							key={thought.id}
							data-stop-at
							style={{ insetInlineStart: `calc(${i} * ${STEP})` }}
							{...stylex.props(styles.stop)}
						>
							<DateLabel date={thought.date} locale={locale} />
						</span>
					))}
				</div>
				<div
					role="slider"
					tabIndex={0}
					aria-label={label}
					aria-valuemin={1}
					aria-valuemax={thoughts.length}
					aria-valuenow={1}
					aria-valuetext={[formatDateShort(first.date, locale), first.text]
						.filter(Boolean)
						.join(": ")}
					{...stylex.props(styles.index)}
				/>
			</div>
		</div>
	);
}
