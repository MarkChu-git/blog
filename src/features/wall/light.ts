/** The rendered wall over the keys of the page (Wall.tsx), where there is a graphics card. */
import { lightAll } from "../../scripts/gpu";
import { still } from "../../scripts/page";

lightAll(".wall-face", false, async ([face], canvas, gone) => {
	const { light } = await import("./scene");
	if (!gone.aborted) {
		canvas.className = "wall-canvas";
		face.insertBefore(canvas, null);
		light(face, canvas, still.matches, gone);
	}
});
