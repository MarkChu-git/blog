import { useEffect, useState } from "react";
import * as stylex from "@stylexjs/stylex";
import { Outline, type OutlineItem } from "@astryxdesign/core/Outline";
import { Text } from "@astryxdesign/core/Text";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";

const styles = stylex.create({
	wrap: { display: "flex", flexDirection: "column", gap: spacingVars["--spacing-3"] },
});

/**
 * Table of contents for the post body. The rendered Portable Text headings
 * carry no ids, so on mount this collects the h2/h3 inside `.prose`, gives each
 * an id when it lacks one, and hands the list to Astryx `Outline`, which
 * brings its own scroll-spy. Hydrate with `client:idle`.
 */
export default function ArticleOutline({ selector = ".prose" }: { selector?: string }) {
	const [items, setItems] = useState<OutlineItem[]>([]);

	useEffect(() => {
		const root = document.querySelector(selector);
		if (!root) return;
		const headings = Array.from(root.querySelectorAll<HTMLHeadingElement>("h2, h3"));
		setItems(
			headings.flatMap((h, i) => {
				if (!h.id) h.id = `heading-${i}`;
				const label = h.textContent?.trim() ?? "";
				return label ? [{ id: h.id, label, level: Number(h.tagName.slice(1)) }] : [];
			}),
		);
	}, [selector]);

	if (items.length === 0) return null;
	return (
		<div {...stylex.props(styles.wrap)}>
			<Text size="xsm" weight="medium" color="disabled">
				On this page
			</Text>
			<Outline items={items} label="Table of contents" density="compact" offset={64} />
		</div>
	);
}
