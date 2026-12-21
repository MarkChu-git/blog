import { CommandPalette } from "@astryxdesign/core/CommandPalette";
import type { SearchableItem, SearchSource } from "@astryxdesign/core/Typeahead";
import { useMemo } from "react";

import { isFollowableHref, isInternalPath } from "../utils/internal-path";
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
	title: string;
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

export interface CommandMenuProps {
	isOpen: boolean;
	onOpenChange: (open: boolean) => void;
	menu: NavItem[];
	onModeChange: (mode: ThemeMode) => void;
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
							id: `go:${r.url}`,
							label: r.title,
							auxiliaryData: { group: GROUP_LABEL[r.collection] ?? "Content", href: r.url },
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
