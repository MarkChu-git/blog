import { Link } from "@astryxdesign/core/Link";
import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { CSSProperties, ReactNode } from "react";

import { DEFAULT_LOCALE, type Locale } from "../../i18n/locale";
import { pageStrings } from "../../i18n/page";
import type { ThoughtLook } from "../../utils/thought";
import { DateLabel } from "../DateLabel";
import { formatDay } from "../format";

/** Marks from one thought to the next, the room they take, and how many go on beyond the ends. */
const MARKS = 12;
const STEP = "8.25rem";
const BEYOND = 30;

// With forced colours the page has no say in a background, unless it names one of theirs.
const styles = stylex.create({
	view: {
		containerType: "inline-size",
		width: "100%",
		maxWidth: "42rem",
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
		gridTemplateColumns: "minmax(0, 1fr)",
		alignItems: "center",
		position: "sticky",
		insetInlineStart: 0,
		width: "100cqw",
	},
	thought: { gridArea: "1 / 1", minWidth: 0, paddingInline: "0.5rem" },
	more: { fontSize: "0.9375rem" },
	morePlace: { marginBlockStart: spacingVars["--spacing-4"], textAlign: "center" },
	ring: {
		gridArea: "2 / 1",
		position: "relative",
		height: "7rem",
		marginInline: "50cqw",
	},
	// As long as the track: the marks beyond its ends must not make it longer.
	marks: {
		position: "absolute",
		insetBlock: 0,
		insetInline: "-50cqw",
		overflowX: "clip",
	},
	mark: {
		position: "absolute",
		insetBlockStart: "1.6875rem",
		width: "1px",
		height: "0.5rem",
		backgroundColor: {
			default: colorVars["--color-text-disabled"],
			"@media (forced-colors: active)": "CanvasText",
		},
	},
	major: {
		height: "0.875rem",
		backgroundColor: {
			default: colorVars["--color-text-primary"],
			"@media (forced-colors: active)": "CanvasText",
		},
	},
	beyond: {
		insetBlockStart: "1.6875rem",
		height: "0.25rem",
		backgroundColor: {
			default: colorVars["--color-text-disabled"],
			"@media (forced-colors: active)": "CanvasText",
		},
	},
	stop: {
		position: "absolute",
		insetBlockStart: 0,
		width: STEP,
		height: "4.125rem",
		marginInlineStart: `calc(${STEP} / -2)`,
		scrollSnapAlign: "center",
		pointerEvents: "none",
		fontSize: "0.875rem",
		lineHeight: 1.5,
		fontVariantNumeric: "tabular-nums",
		whiteSpace: "nowrap",
		color: colorVars["--color-text-secondary"],
	},
	// It goes round with the ring, and its place stays: the ring comes to rest on places.
	day: { display: "grid", placeItems: "end center", height: "100%", pointerEvents: "auto" },
	// The ribs one holds it by; how round it is, and the metal itself, lie over them and stand still.
	ribs: {
		position: "absolute",
		insetInline: 0,
		insetBlock: "4.5rem 0",
		backgroundImage: `linear-gradient(90deg, ${colorVars["--color-border"]} 0 70%, transparent 70% 100%)`,
		backgroundSize: `calc(${STEP} / ${MARKS}) 100%`,
	},
	barrel: {
		gridArea: "2 / 1",
		position: "sticky",
		insetInlineStart: 0,
		width: "100cqw",
		pointerEvents: "none",
	},
	// The one line that stands still: what is under it is in focus.
	index: {
		gridArea: "2 / 1",
		position: "sticky",
		insetInlineStart: "calc(50cqw - 0.75rem)",
		zIndex: 1,
		width: "1.5rem",
		height: "1.625rem",
		borderRadius: "0.375rem",
		pointerEvents: "none",
		"::before": {
			content: "''",
			position: "absolute",
			insetInlineStart: "calc(50% - 1px)",
			insetBlockStart: 0,
			width: "2px",
			height: "1.375rem",
			borderRadius: "1px",
			backgroundColor: {
				default: colorVars["--color-accent"],
				"@media (forced-colors: active)": "CanvasText",
			},
		},
	},
	alone: { display: "grid", justifyItems: "center", gap: spacingVars["--spacing-5"] },
});

const vars = (values: Record<`--${string}`, number>) => values as CSSProperties;

/** One thought in the lens: its rendered content, and a way to the rest of it. */
export function Thought({
	i,
	look,
	rest,
	locale = DEFAULT_LOCALE,
	children,
}: {
	/** Its place on the ring. */
	i: number;
	look: ThoughtLook;
	/** Where to read on, when there is more than fits. */
	rest?: string;
	locale?: Locale;
	children?: ReactNode;
}) {
	return (
		<div data-thought data-look={look} style={vars({ "--i": i })} {...stylex.props(styles.thought)}>
			{children}
			{rest ? (
				<div data-word style={vars({ "--s": 1 })} {...stylex.props(styles.morePlace)}>
					<Link href={rest} color="secondary" xstyle={styles.more}>
						{pageStrings[locale].home.readOn}
					</Link>
				</div>
			) : null}
		</div>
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
	dates,
	said,
	label,
	locale = DEFAULT_LOCALE,
	children,
}: {
	/** When each of them was written, the newest first. */
	dates: (Date | null)[];
	/** The first one in words, for who cannot see it; the others are read from the page. */
	said: string;
	/** What the ring turns. */
	label: string;
	locale?: Locale;
	/** A `Thought` for each date. */
	children?: ReactNode;
}) {
	const last = dates.length - 1;
	if (last < 1) {
		return (
			<div data-reveal {...stylex.props(styles.alone)}>
				{children}
				<DateLabel date={dates[0]} locale={locale} />
			</div>
		);
	}
	const days = dates.map((date, i) =>
		date ? formatDay(date, dates[i - 1] ?? undefined, locale) : "",
	);
	return (
		<div data-focus style={vars({ "--last": last })} {...stylex.props(styles.view)}>
			<div {...stylex.props(styles.track)}>
				<div data-stage {...stylex.props(styles.stage)}>
					{children}
				</div>
				<div aria-hidden="true" data-ring {...stylex.props(styles.ring)}>
					<div data-marks {...stylex.props(styles.marks)}>
						<div data-ribs {...stylex.props(styles.ribs)} />
						{Array.from({ length: last * MARKS + 1 + 2 * BEYOND }, (_, n) => n - BEYOND).map(
							(i) => (
								<i
									key={i}
									data-mark-at
									style={{ insetInlineStart: `calc(50cqw + ${i} * ${STEP} / ${MARKS})` }}
									{...stylex.props(
										styles.mark,
										i % MARKS === 0 && styles.major,
										(i < 0 || i > last * MARKS) && styles.beyond,
									)}
								/>
							),
						)}
					</div>
					{days.map((day, i) => (
						<span
							// oxlint-disable-next-line react/no-array-index-key -- its place is what it is
							key={i}
							data-stop-at
							style={{ insetInlineStart: `calc(${i} * ${STEP})` }}
							{...stylex.props(styles.stop)}
						>
							<span data-day {...stylex.props(styles.day)}>
								<time dateTime={dates[i]?.toISOString()}>{day}</time>
							</span>
						</span>
					))}
				</div>
				<div aria-hidden="true" data-barrel {...stylex.props(styles.barrel)} />
				<div
					role="slider"
					tabIndex={0}
					aria-label={label}
					aria-valuemin={1}
					aria-valuemax={dates.length}
					aria-valuenow={1}
					aria-valuetext={[days[0], said].filter(Boolean).join(": ")}
					{...stylex.props(styles.index)}
				/>
			</div>
		</div>
	);
}
