import {
	CommandPalette,
	CommandPaletteInput,
	useCommandPaletteContext,
} from "@astryxdesign/core/CommandPalette";
import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import type { SearchableItem, SearchSource } from "@astryxdesign/core/Typeahead";
import { useEffect, useEffectEvent, useMemo } from "react";

import { DEFAULT_LOCALE, localePath, type Locale } from "../../i18n/locale";
import { shellStrings } from "../../i18n/shell";
import type { NavItem } from "../masthead/Masthead";
import type { Hit } from "../search/search";
import { snippetLine } from "../search/snippet";
import type { ThemeMode } from "../theme-switch/theme-mode";
import { isFollowableHref, isInternalPath } from "./internal-path";

interface Aux {
	group: string;
	href?: string;
	mode?: ThemeMode;
}
type Item = SearchableItem<Aux>;

/** The palette's own words, the few of Astryx's catalogue that it uses. */
const ASTRYX_ZH = {
	"@astryx.commandPalette.input.label": "搜索命令",
	"@astryx.commandPalette.list.label": "命令",
	"@astryx.commandPalette.loading": "正在加载",
	"@astryx.commandPalette.resultCount": "{count, number} 个结果",
	"@astryx.commandPalette.footer.navigate": "移动",
	"@astryx.commandPalette.footer.select": "选择",
	"@astryx.commandPalette.footer.close": "关闭",
};

const THEMES: ThemeMode[] = ["light", "dark", "system"];

/** Never empty: the palette filters by label and throws on a missing one. */
const hitLabel = (hit: Hit) => [hit.title, snippetLine(hit.snippet)].find(Boolean);

export interface CommandMenuProps {
	locale?: Locale;
	/** This page, or the nearest thing to it, in the other language. */
	otherHref?: string;
	isOpen: boolean;
	onOpenChange: (open: boolean) => void;
	menu: NavItem[];
	onModeChange: (mode: ThemeMode) => void;
	/** What was typed while this chunk was loading. Called once, when the input can take it. */
	takeTyped?: () => string;
}

/** The palette's input, starting with what was typed before it existed. */
function Input({
	takeTyped,
	placeholder,
}: Pick<CommandMenuProps, "takeTyped"> & { placeholder: string }) {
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
	return <CommandPaletteInput placeholder={placeholder} />;
}

/**
 * Real in-place command palette (⌘K): jump to a page, switch theme, or search the site's content.
 * Loaded by src/features/palette/shell.ts when it is first opened.
 */
export default function CommandMenu({
	locale = DEFAULT_LOCALE,
	otherHref,
	isOpen,
	onOpenChange,
	menu,
	onModeChange,
	takeTyped,
}: CommandMenuProps) {
	const t = shellStrings[locale].palette;
	const language = shellStrings[locale].otherLanguage.name;
	const source = useMemo<SearchSource<Item>>(() => {
		const go: Item[] = [
			...menu.map((m) => ({
				id: `go:${m.url}`,
				label: m.label,
				auxiliaryData: { group: t.goTo, href: m.url },
			})),
			...[
				{ label: shellStrings[locale].archive, href: localePath(locale, "/archive") },
				{ label: t.feed, href: localePath(locale, "/rss.xml") },
				...(otherHref ? [{ label: language, href: otherHref }] : []),
			].map(({ label, href }) => ({
				id: `go:${href}`,
				label,
				auxiliaryData: { group: t.goTo, href },
			})),
		];
		const theme: Item[] = THEMES.map((mode) => ({
			id: `theme:${mode}`,
			label: t.theme[mode],
			auxiliaryData: { group: t.appearance, mode },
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
				if (q.length < (locale === "zh" ? 1 : 2)) {
					return matches;
				}
				controller?.abort();
				controller = new AbortController();
				try {
					const address = localePath(locale, "/search.json");
					const res = await fetch(`${address}?q=${encodeURIComponent(query.trim())}`, {
						signal: controller.signal,
					});
					if (!res.ok) {
						return matches;
					}
					const { items = [] } = await res.json<{ items?: Hit[] }>();
					const found: Item[] = items
						.filter((hit) => isInternalPath(hit.url))
						.map((hit) => ({
							id: `go:${hit.url}`,
							label: hitLabel(hit) ?? t.untitled,
							auxiliaryData: {
								group: t.collections[hit.collection] ?? t.content,
								href: hit.url,
							},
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
	}, [menu, locale, otherHref, language, t]);

	const dialog = (
		<CommandPalette<Item>
			isOpen={isOpen}
			onOpenChange={onOpenChange}
			searchSource={source}
			input={<Input takeTyped={takeTyped} placeholder={t.placeholder} />}
			label={t.label}
			emptySearchText={t.empty}
			emptyBootstrapText={t.start}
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

	// Astryx speaks English unless told otherwise.
	return locale === "zh" ? (
		<InternationalizationProvider locale="zh-CN" overrides={{ "zh-CN": ASTRYX_ZH }}>
			{dialog}
		</InternationalizationProvider>
	) : (
		dialog
	);
}
