/** The light on the covers of series, which are printed on keys (`[data-keycap]`, Cover.tsx). */
import { lightAll } from "../../../scripts/gpu";
import { still } from "../../../scripts/page";

lightAll("[data-keycap]", true, async (covers, canvas, gone) => {
	const { light } = await import("./scene");
	if (!gone.aborted) {
		light(covers, canvas, still.matches);
	}
});
