import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { parse } from "yaml";

import { fromRoot } from "./paths";

export interface Step {
	name?: string;
	id?: string;
	uses?: string;
	run?: string;
	"timeout-minutes"?: number;
	if?: string;
	env?: Record<string, string>;
	with?: Record<string, unknown>;
	"working-directory"?: string;
}

export interface Job {
	name?: string;
	"runs-on"?: string;
	needs?: string | string[];
	if?: string;
	"timeout-minutes"?: number;
	permissions?: string | Record<string, string>;
	concurrency?: { group: string; "cancel-in-progress"?: boolean };
	environment?: string | { name: string; url?: string };
	env?: Record<string, string>;
	outputs?: Record<string, string>;
	strategy?: { "fail-fast"?: boolean; matrix?: Record<string, unknown> };
	steps?: Step[];
}

export interface Workflow {
	file: string;
	text: string;
	name?: string;
	on: string | string[] | Record<string, unknown>;
	permissions?: string | Record<string, string>;
	concurrency?: { group: string; "cancel-in-progress"?: boolean };
	env?: Record<string, string>;
	jobs: Record<string, Job>;
}

export const WORKFLOW_DIR = fromRoot(".github/workflows");

/** Every workflow file, parsed. */
export function loadWorkflows(): Workflow[] {
	const out: Workflow[] = [];
	for (const file of readdirSync(WORKFLOW_DIR).toSorted()) {
		if (/\.ya?ml$/u.test(file)) {
			const text = readFileSync(path.join(WORKFLOW_DIR, file), "utf8");
			out.push({ ...(parse(text) as Omit<Workflow, "file" | "text">), file, text });
		}
	}
	return out;
}

/** One workflow by file name; throws so a renamed file fails loudly instead of as `undefined`. */
export function workflow(file: string): Workflow {
	const found = loadWorkflows().find((wf) => wf.file === file);
	if (!found) {
		throw new Error(`no workflow named ${file}`);
	}
	return found;
}

/** One record per step across all workflows. */
export interface FlatStep {
	file: string;
	jobId: string;
	job: Job;
	index: number;
	step: Step;
}

export function flatSteps(workflows: Workflow[]): FlatStep[] {
	return workflows.flatMap((wf) =>
		Object.entries(wf.jobs).flatMap(([jobId, job]) =>
			(job.steps ?? []).map((step, index) => ({ file: wf.file, jobId, job, index, step })),
		),
	);
}

/** Names of the events a workflow listens to. */
export function triggers(wf: Workflow): string[] {
	if (typeof wf.on === "string") {
		return [wf.on];
	}
	if (Array.isArray(wf.on)) {
		return wf.on;
	}
	return Object.keys(wf.on);
}

/** `needs` as an array. */
export function needsOf(job: Job): string[] {
	if (job.needs === undefined) {
		return [];
	}
	return Array.isArray(job.needs) ? job.needs : [job.needs];
}
