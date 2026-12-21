/** Plain image data handed from the Astro shells to React components. */
export interface ShowcaseImage {
	src: string;
	alt: string;
	width?: number;
	height?: number;
}

/** Attribute bags from `entry.edit.*` (empty outside visual-editing mode). */
export type EditAttrs = Record<string, string | undefined>;

const dimension = (v: unknown) =>
	typeof v === "number" && Number.isFinite(v) && v > 0 ? v : undefined;

/**
 * Resolve an emdash image field value to a plain URL. A direct `src` wins, else the local media
 * proxy by storage key / id.
 */
export function toImage(value: unknown): ShowcaseImage | undefined {
	if (!value || typeof value !== "object") {
		return undefined;
	}
	const img = value as Record<string, unknown>;
	const alt = typeof img.alt === "string" ? img.alt : "";

	let src: string | undefined;
	if (typeof img.src === "string" && img.src) {
		src = img.src;
	} else {
		const meta = img.meta as Record<string, unknown> | undefined;
		const key =
			(typeof meta?.storageKey === "string" ? meta.storageKey : undefined) ??
			(typeof img.id === "string" && img.id ? img.id : undefined);
		if (key) {
			src = `/_emdash/api/media/file/${key}`;
		}
	}
	if (!src) {
		return undefined;
	}
	return { src, alt, width: dimension(img.width), height: dimension(img.height) };
}

export const stageLabels: Record<string, string> = {
	active: "Active",
	maintained: "Maintained",
	archived: "Archived",
	idea: "Idea",
};
