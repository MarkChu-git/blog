import { Theme } from "@astryxdesign/core/theme";
import type { ComponentType } from "react";
import { createRoot } from "react-dom/client";

import { catTheme } from "../../ui/theme/cat";
import { currentThemeMode } from "../theme-switch/theme-mode";

/**
 * Gives a component that only appears when asked for a place of its own at the end of the page, and
 * returns the function that draws it there. The pages are not React in the browser, so this module
 * brings React with it: load it together with the component.
 */
export function overlay<P extends object>(Component: ComponentType<P>): (props: P) => void {
	const host = document.createElement("div");
	document.body.appendChild(host);
	const root = createRoot(host);
	return (props) => {
		root.render(
			<Theme theme={catTheme} mode={currentThemeMode()}>
				<Component {...props} />
			</Theme>,
		);
	};
}
