import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import BranchedMenu, { type BranchedMenuItem } from "../vendor/reactbits/BranchedMenu";

const styles = stylex.create({
	label: {
		fontSize: "0.8125rem",
		lineHeight: 1.5,
		color: colorVars["--color-text-disabled"],
	},
	wrap: { display: "flex", flexDirection: "column", gap: spacingVars["--spacing-3"] },
});

interface Heading {
	id: string;
	label: string;
	level: 2 | 3;
	el: HTMLElement;
}

/** Heading is "current" once it has scrolled past this distance from the top. */
const SPY_OFFSET = 112;

function scrollToHeading(h: Heading | undefined) {
	if (!h) {
		return;
	}
	const reduce = globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
	h.el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
	history.replaceState(null, "", `#${h.id}`);
}

/**
 * Table of contents for the post body, drawn as a branched tree (React Bits "BranchedMenu"): each
 * h2 is a section off the trunk, its h3s are the branches. The rendered Portable Text headings
 * carry no ids, so on mount this collects the h2/h3 inside `.prose`, gives each an id, and follows
 * the scroll position to light the current branch. Hydrate with `client:media`: a window too narrow
 * for the column never loads it.
 */
export default function ArticleOutline({
	selector = ".prose",
	label = "On this page",
}: {
	selector?: string;
	/** What stands over the list. */
	label?: string;
}) {
	const [headings, setHeadings] = useState<Heading[]>([]);
	const [active, setActive] = useState("");
	// After a click the page may not be able to scroll far enough for the spy to
	// agree (end of page), so the clicked row stays active while it scrolls.
	const pinnedUntil = useRef(0);

	useEffect(() => {
		const root = document.querySelector(selector);
		if (!root) {
			return;
		}
		const found = [...root.querySelectorAll<HTMLElement>("h2, h3")].flatMap((el, i) => {
			if (!el.id) {
				el.id = `heading-${i}`;
			}
			const text = el.textContent.trim();
			const level: 2 | 3 = el.tagName === "H2" ? 2 : 3;
			return text ? [{ id: el.id, label: text, level, el }] : [];
		});
		setHeadings(found);
	}, [selector]);

	// Scroll-spy: the last heading whose top has passed SPY_OFFSET.
	useEffect(() => {
		if (headings.length === 0) {
			return;
		}
		let raf = 0;
		const update = () => {
			raf = 0;
			if (performance.now() < pinnedUntil.current) {
				return;
			}
			let current = headings[0];
			for (const h of headings) {
				if (h.el.getBoundingClientRect().top - SPY_OFFSET <= 0) {
					current = h;
				} else {
					break;
				}
			}
			setActive(current.id);
		};
		const onScroll = () => {
			if (!raf) {
				raf = requestAnimationFrame(update);
			}
		};
		update();
		window.addEventListener("scroll", onScroll, { passive: true });
		window.addEventListener("resize", onScroll);
		return () => {
			window.removeEventListener("scroll", onScroll);
			window.removeEventListener("resize", onScroll);
			if (raf) {
				cancelAnimationFrame(raf);
			}
		};
	}, [headings]);

	// h2 -> section; its h3s -> branches. An h2 with no h3s is a plain row.
	// An h3 before any h2 becomes a plain row as well.
	const items = useMemo<BranchedMenuItem[]>(() => {
		const out: BranchedMenuItem[] = [];
		for (const h of headings) {
			const last = out.at(-1);
			if (h.level === 3 && last?.children) {
				last.children.push({ value: h.id, label: h.label });
			} else if (h.level === 3) {
				out.push({ value: h.id, label: h.label });
			} else {
				out.push({ value: h.id, label: h.label, children: [] });
			}
		}
		// Collapse h2s that ended up with no branches into plain rows.
		return out.map((it) => (it.children?.length === 0 ? { value: it.value, label: it.label } : it));
	}, [headings]);

	const byId = useCallback((id: string) => headings.find((h) => h.id === id), [headings]);

	if (headings.length === 0) {
		return null;
	}
	return (
		<div {...stylex.props(styles.wrap)}>
			<span {...stylex.props(styles.label)}>{label}</span>
			<BranchedMenu
				items={items}
				active={active}
				defaultOpen={items.flatMap((it, i) => (it.children ? [i] : []))}
				onSelect={(value) => {
					pinnedUntil.current = performance.now() + 1000;
					setActive(value);
					scrollToHeading(byId(value));
				}}
				onToggle={(index, open) => {
					const item = items[index];
					if (open && item.value) {
						pinnedUntil.current = performance.now() + 1000;
						setActive(item.value);
						scrollToHeading(byId(item.value));
					}
				}}
				color="var(--color-text)"
				accentColor="var(--color-text-accent)"
				lineColor="var(--color-border-emphasized)"
				width={196}
				rowHeight={38}
				indent={22}
				trunk={8}
				radius={8}
				fontSize={14}
			/>
		</div>
	);
}
