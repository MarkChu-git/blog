import {
	CommandPalette,
	CommandPaletteInput,
	useCommandPaletteContext,
} from "@astryxdesign/core/CommandPalette";
import type { SearchableItem, SearchSource } from "@astryxdesign/core/Typeahead";
import { useEffect, useEffectEvent, useMemo } from "react";

import { isFollowableHref, isInternalPath } from "../utils/internal-path";
import { snippetLine } from "../utils/snippet";
import type { NavItem } from "./Masthead";
import type { ThemeMode } from "./theme-mode";

interface Aux {
	group: string;
	href?: string;
	mode?: ThemeMode;
}
type Item = SearchableItem<Aux>;

interface ApiItem {
	url: string;
	collection: string;
	slug?: string | null;
	/** Notes have none. */
	title?: string | null;
	snippet?: string | null;
}

const GROUP_LABEL: Record<string, string> = {
	posts: "Writing",
	notes: "Notes",
	docs: "Docs",
	projects: "Projects",
	pages: "Pages",
};

const THEMES: { mode: ThemeMode; label: string }[] = [
	{ mode: "light", label: "Theme: Light" },
	{ mode: "dark", label: "Theme: Dark" },
	{ mode: "system", label: "Theme: System" },
];

/** Notes share one page, so a note is a place on it. */
const hitUrl = (r: ApiItem) =>
	r.collection === "notes" && r.slug ? `/notes#${encodeURIComponent(r.slug)}` : r.url;

/** Never empty: the palette filters by label and throws on a missing one. */
const hitLabel = (r: ApiItem) =>
	[r.title, snippetLine(r.snippet ?? "")].find(Boolean) ?? "Untitled";

export interface CommandMenuProps {
	isOpen: boolean;
	onOpenChange: (open: boolean) => void;
	menu: NavItem[];
	onModeChange: (mode: ThemeMode) => void;
	/** What was typed while this chunk was loading. Called once, when the input can take it. */
	takeTyped?: () => string;
}

/** The palette's input, starting with what was typed before it existed. */
function Input({ takeTyped }: Pick<CommandMenuProps, "takeTyped">) {
	const palette = useCommandPaletteContext();
	const take = useEffectEvent(() => {
		const typed = takeTyped?.();
		if (typed) {
			palette?.setSearch(typed);
		}
	});
	useEffect(() => {
		// A frame later: the palette's own first (empty) search runs after this effect and would win.
		const frame = requestAnimationFrame(() => {
			take();
		});
		return () => {
			cancelAnimationFrame(frame);
		};
	}, []);
	return <CommandPaletteInput />;
}

/**
 * Real in-place command palette (⌘K): jump to a page, switch theme, or search the site's content
 * through EmDash's search API. Loaded lazily by SiteShell, so it costs nothing until it is first
 * opened.
 */
export default function CommandMenu({
	isOpen,
	onOpenChange,
	menu,
	onModeChange,
	takeTyped,
}: CommandMenuProps) {
	const source = useMemo<SearchSource<Item>>(() => {
		const go: Item[] = [
			...menu.map((m) => ({
				id: `go:${m.url}`,
				label: m.label,
				auxiliaryData: { group: "Go to", href: m.url },
			})),
			{ id: "go:/archive", label: "Archive", auxiliaryData: { group: "Go to", href: "/archive" } },
			{ id: "go:/rss.xml", label: "RSS feed", auxiliaryData: { group: "Go to", href: "/rss.xml" } },
		];
		const theme: Item[] = THEMES.map((t) => ({
			id: `theme:${t.mode}`,
			label: t.label,
			auxiliaryData: { group: "Appearance", mode: t.mode },
		}));
		// Menu entries may repeat the fixed ones (Archive, RSS): keep one item per id.
		const local = [...new Map([...go, ...theme].map((i) => [i.id, i])).values()];
		let controller: AbortController | null = null;

		return {
			bootstrap: () => local,
			cancel: () => controller?.abort(),
			async search(query, context) {
				const q = query.trim().toLowerCase();
				const matches = local.filter((i) => i.label.toLowerCase().includes(q));
				context?.update(matches);
				if (q.length < 2) {
					return matches;
				}
				controller?.abort();
				controller = new AbortController();
				try {
					const res = await fetch(
						`/_emdash/api/search?q=${encodeURIComponent(query.trim())}&limit=8`,
						{
							signal: controller.signal,
						},
					);
					if (!res.ok) {
						return matches;
					}
					const json = await res.json<{ data?: { items?: ApiItem[] } }>();
					const found: Item[] = (json.data?.items ?? [])
						.filter((r) => isInternalPath(r.url))
						.map((r) => ({
							id: `go:${hitUrl(r)}`,
							label: hitLabel(r),
							auxiliaryData: { group: GROUP_LABEL[r.collection] ?? "Content", href: hitUrl(r) },
						}));
					// A result can point at a page the menu already lists: keep one option per id.
					const taken = new Set(matches.map((i) => i.id));
					const fresh = found.filter((i) => !taken.has(i.id) && taken.add(i.id));
					return [...matches, ...fresh];
				} catch {
					return matches;
				}
			},
		};
	}, [menu]);

	return (
		<CommandPalette<Item>
			isOpen={isOpen}
			onOpenChange={onOpenChange}
			searchSource={source}
			input={<Input takeTyped={takeTyped} />}
			label="Search and commands"
			emptySearchText="Nothing found"
			emptyBootstrapText="Type to search"
			onValueChange={(id) => {
				onOpenChange(false);
				if (id.startsWith("theme:")) {
					onModeChange(id.slice("theme:".length) as ThemeMode);
					return;
				}
				const href = id.slice("go:".length);
				if (isFollowableHref(href)) {
					location.assign(href);
				}
			}}
		/>
	);
}
