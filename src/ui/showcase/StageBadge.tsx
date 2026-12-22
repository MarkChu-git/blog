import { DEFAULT_LOCALE, type Locale } from "../../i18n/locale";
import { pageStrings } from "../../i18n/page";
import { StatusMark, type Level } from "../StatusMark";

const levels: Record<string, Level> = { archived: 0, idea: 1, active: 2, maintained: 3 };

/** Project stage as a quiet status mark; only "active" gets the accent. */
export function StageBadge({
	stage,
	locale = DEFAULT_LOCALE,
}: {
	stage?: string | null;
	locale?: Locale;
}) {
	if (!stage) {
		return null;
	}
	return (
		<StatusMark
			label={pageStrings[locale].projects.stage[stage] ?? stage}
			level={levels[stage] ?? 0}
			accent={stage === "active"}
		/>
	);
}
