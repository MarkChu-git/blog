import {
	CommandPalette,
	CommandPaletteInput,
	useCommandPaletteContext,
} from "@astryxdesign/core/CommandPalette";
import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import type { SearchableItem, SearchSource } from "@astryxdesign/core/Typeahead";
import { useEffect, useEffectEvent, useMemo } from "react";

import { DEFAULT_LOCALE, localePath, type Locale } from "../i18n/locale";
import { shellStrings } from "../i18n/shell";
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
	/** A note can do without a slug; its place on the page is then its id. */
	slug?: string | null;
	id?: string;
	/** Notes have none. */
	title?: string | null;
	snippet?: string | null;
}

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

/** Notes share one page, so a note is a place on it. */
const hitUrl = (r: ApiItem, locale: Locale) =>
	r.collection === "notes"
		? `${localePath(locale, "/notes")}#${encodeURIComponent(r.slug ?? r.id ?? "")}`
		: r.url;

/** Never empty: the palette filters by label and throws on a missing one. */
const hitLabel = (r: ApiItem) => [r.title, snippetLine(r.snippet ?? "")].find(Boolean);

/** EmDash's index does not cut Chinese into words, so Chinese has a search of its own. */
const searchUrl = (query: string, locale: Locale) =>
	locale === "zh"
		? `/zh/search.json?q=${encodeURIComponent(query)}`
		: `/_emdash/api/search?q=${encodeURIComponent(query)}&limit=8&locale=${locale}`;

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
 * Real in-place command palette (⌘K): jump to a page, switch theme, or search the site's content
 * through EmDash's search API. Loaded by src/scripts/shell.ts when it is first opened.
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
					const res = await fetch(searchUrl(query.trim(), locale), {
						signal: controller.signal,
					});
					if (!res.ok) {
						return matches;
					}
					const json = await res.json<{ data?: { items?: ApiItem[] } }>();
					const found: Item[] = (json.data?.items ?? [])
						.filter((r) => isInternalPath(r.url))
						.map((r) => ({
							id: `go:${hitUrl(r, locale)}`,
							label: hitLabel(r) ?? t.untitled,
							auxiliaryData: {
								group: t.collections[r.collection] ?? t.content,
								href: hitUrl(r, locale),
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
