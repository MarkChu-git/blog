import { Badge } from "@astryxdesign/core/Badge";

import { stageLabels } from "./media";

/** Project stage as a quiet status badge; only "active" gets colour. */
export function StageBadge({ stage }: { stage?: string | null }) {
	if (!stage) {
		return null;
	}
	return (
		<Badge
			label={stageLabels[stage] ?? stage}
			variant={stage === "active" ? "success" : "neutral"}
		/>
	);
}
