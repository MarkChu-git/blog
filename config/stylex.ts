import stylex from "@stylexjs/unplugin";
import type { Plugin } from "vite-plus";

/** The compiler of StyleX, and where its stylesheet goes. */
export const stylexCss = (isDev: boolean): Plugin =>
	stylex.vite({
		// StyleX appends its rules to ONE css asset. By default that is "the first .css asset",
		// which changes when a lazily loaded chunk imports CSS, and the
		// masthead then loses its styles until that chunk loads. Pin it to the layout's sheet.
		cssInjectionTarget: (fileName) => /(^|\/)Base\.[\w-]+\.css$/u.test(fileName),
		// For older browsers it writes `light-dark()` as two variables, which the build sets beside
		// every `color-scheme`. In development nobody sets them, and those colours would be missing.
		...(isDev && { lightningcssOptions: { targets: {} } }),
	}) as Plugin;
