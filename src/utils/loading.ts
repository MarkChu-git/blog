/**
 * When a picture is fetched: at once if it is on the screen from the start, or else when it is
 * near.
 */
export const loadingOf = (isFirst = false) =>
	isFirst ? ({ loading: "eager", fetchpriority: "high" } as const) : ({ loading: "lazy" } as const);
