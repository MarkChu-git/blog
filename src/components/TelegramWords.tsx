import * as stylex from "@stylexjs/stylex";

import type { Words } from "../link/telegram";
import { telegram as styles } from "./looks/telegram";

const LOOKS = {
	a: styles.link,
	code: styles.code,
	pre: styles.code,
	blockquote: styles.box,
	b: styles.strong,
	i: undefined,
	u: undefined,
	s: undefined,
};

/**
 * The words of a post. The one piece of a text that is React, and only on the server: Astro puts
 * space between the parts of a sentence.
 */
export function TelegramWords({ words }: { words: Words[] }) {
	return words.map((part, place) => {
		if (typeof part === "string") {
			return part;
		}
		const { as: As, href, inside } = part;
		return (
			<As
				// oxlint-disable-next-line react/no-array-index-key -- drawn once, on the server
				key={place}
				{...stylex.props(LOOKS[As])}
				{...(href && { href, target: "_blank", rel: "noopener noreferrer" })}
			>
				<TelegramWords words={inside} />
			</As>
		);
	});
}
