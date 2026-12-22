import type { CSSProperties } from "react";

import { catTheme } from "../theme/cat";
import {
	BESIDE_IMAGE,
	FOOTER,
	GAP,
	LINE,
	PADDING,
	PLACES,
	TITLE_INSET,
	toPixels,
	WALL_IMAGE,
	type Companion,
} from "./places";
import { isChinese, words } from "./title";

export interface ShareCardProps {
	title: string;
	/** A sentence under the title. Only the site itself has one. */
	line?: string;
	/** The site's name, on the cards of what is in it. */
	site?: string;
	date?: string;
	companion: Companion;
	/** Size of the title in px: the largest of `TITLE_SIZES` that fits (src/utils/share-image.ts). */
	size: number;
}

/** A colour of the theme, as a `light-dark()` pair; the card is always in the light one. */
const ink = (name: "--color-text-primary" | "--color-text-secondary") => catTheme.tokens[name];

export function ShareTitle({ title, size }: Pick<ShareCardProps, "title" | "size">) {
	const chinese = isChinese(title);
	return (
		<div
			style={{
				display: "block",
				fontFamily: "Geist, Noto Sans SC",
				fontSize: size,
				fontWeight: chinese ? 540 : 600,
				lineHeight: chinese ? 1.26 : 1.06,
				letterSpacing: chinese ? 0 : "-0.04em",
				wordBreak: chinese ? "keep-all" : "normal",
				textWrap: "balance",
			}}
		>
			{words(title)}
		</div>
	);
}

const fill: CSSProperties = { position: "absolute", display: "flex" };

/**
 * What a link to the site looks like where it is shared: a close-up of the wall of keys, with the
 * title on the largest key and beside it the cat, or the entry's own picture on a key of its own.
 * Not drawn by a browser but by Takumi (src/utils/share-image.ts), which reads inline styles only.
 */
export function ShareCard({ title, line, site, date, companion, size }: ShareCardProps) {
	const { title: key, beside } = PLACES[companion];
	return (
		<div
			style={{
				...fill,
				inset: 0,
				colorScheme: "light",
				fontFamily: "Geist, Noto Sans SC",
				color: ink("--color-text-primary"),
			}}
		>
			<img
				src={WALL_IMAGE}
				alt=""
				style={{ position: "absolute", width: "100%", height: "100%" }}
			/>
			<div
				style={{
					...fill,
					...toPixels(key, TITLE_INSET),
					flexDirection: "column",
					justifyContent: "space-between",
					padding: `${PADDING.block}px ${PADDING.inline}px`,
				}}
			>
				<div style={{ display: "flex", flexDirection: "column", rowGap: GAP }}>
					<ShareTitle title={title} size={size} />
					{line ? (
						<div
							style={{
								fontSize: 34,
								lineHeight: `${LINE}px`,
								lineClamp: 1,
								color: ink("--color-text-secondary"),
							}}
						>
							{line}
						</div>
					) : null}
				</div>
				<div
					style={{
						display: "flex",
						justifyContent: "space-between",
						height: FOOTER,
						fontSize: 26,
						fontWeight: 510,
						lineHeight: `${FOOTER}px`,
						color: ink("--color-text-secondary"),
					}}
				>
					<span>{site}</span>
					<span>{date}</span>
				</div>
			</div>
			<img
				src={BESIDE_IMAGE}
				alt=""
				style={
					companion === "cat"
						? { position: "absolute", ...toPixels(beside, 0.16) }
						: // The rim of the key stays around the picture.
							{
								position: "absolute",
								...toPixels(beside, 0.1),
								objectFit: "cover",
								borderRadius: 8,
							}
				}
			/>
		</div>
	);
}
