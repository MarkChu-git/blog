/** One date format for the whole site: "December 20, 2026". */
export function formatDate(date: Date | string | null | undefined): string {
	if (!date) {
		return "";
	}
	const d = typeof date === "string" ? new Date(date) : date;
	if (Number.isNaN(d.getTime())) {
		return "";
	}
	return d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}

/** Compact numeric date for mono meta text: "2026-12-20". */
export function formatDateShort(date: Date | string | null | undefined): string {
	if (!date) {
		return "";
	}
	const d = typeof date === "string" ? new Date(date) : date;
	if (Number.isNaN(d.getTime())) {
		return "";
	}
	return d.toISOString().slice(0, 10);
}
