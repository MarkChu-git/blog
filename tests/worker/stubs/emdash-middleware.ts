/**
 * Stands in for `emdash/middleware`, whose real implementation boots the whole CMS runtime (virtual
 * config, database dialect, plugin registry). The scheduled handler only needs `runScheduledTasks`;
 * tests drive it through `scheduler`.
 */
export interface ScheduledRun {
	onPublished: (refs: { collection: string; id: string }[]) => unknown;
	invalidateContentCache: (tags: string[]) => unknown;
	publishUpcomingWithinMs: number;
}

export const scheduler: {
	calls: ScheduledRun[];
	impl: (run: ScheduledRun) => Promise<{ published: { collection: string; id: string }[] }>;
} = {
	calls: [],
	impl: () => Promise.resolve({ published: [] }),
};

export function runScheduledTasks(run: ScheduledRun) {
	scheduler.calls.push(run);
	return scheduler.impl(run);
}

export function withEmDashRuntime<T>(fn: () => T): T {
	return fn();
}
