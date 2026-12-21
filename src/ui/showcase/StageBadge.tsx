import { StatusMark, type Level } from "../StatusMark";
import { stageLabels } from "./media";

const levels: Record<string, Level> = { archived: 0, idea: 1, active: 2, maintained: 3 };

/** Project stage as a quiet status mark; only "active" gets the accent. */
export function StageBadge({ stage }: { stage?: string | null }) {
	if (!stage) {
		return null;
	}
	return (
		<StatusMark
			label={stageLabels[stage] ?? stage}
			level={levels[stage] ?? 0}
			accent={stage === "active"}
		/>
	);
}
