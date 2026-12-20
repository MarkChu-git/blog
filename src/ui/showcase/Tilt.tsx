import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

/**
 * Gentle 3D tilt that follows the pointer, plus a `--tx/--ty` (-1..1) pair children can read for
 * parallax. Mouse only (no hover on touch), and off with reduced motion. Springs back on leave via
 * a CSS transition.
 */
export function Tilt({ children, style }: { children: ReactNode; style?: CSSProperties }) {
	const ref = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const el = ref.current;
		if (!el) {
			return;
		}
		const fine = globalThis.matchMedia("(hover: hover) and (pointer: fine)");
		const reduce = globalThis.matchMedia("(prefers-reduced-motion: reduce)");
		if (!fine.matches || reduce.matches) {
			return;
		}

		let raf = 0;
		let nx = 0;
		let ny = 0;
		const apply = () => {
			raf = 0;
			el.style.setProperty("--tx", nx.toFixed(3));
			el.style.setProperty("--ty", ny.toFixed(3));
		};
		const onMove = (e: PointerEvent) => {
			const r = el.getBoundingClientRect();
			nx = ((e.clientX - r.left) / r.width) * 2 - 1;
			ny = ((e.clientY - r.top) / r.height) * 2 - 1;
			el.dataset.tilting = "";
			if (!raf) {
				raf = requestAnimationFrame(apply);
			}
		};
		const onLeave = () => {
			nx = 0;
			ny = 0;
			delete el.dataset.tilting;
			if (!raf) {
				raf = requestAnimationFrame(apply);
			}
		};
		el.addEventListener("pointermove", onMove);
		el.addEventListener("pointerleave", onLeave);
		return () => {
			el.removeEventListener("pointermove", onMove);
			el.removeEventListener("pointerleave", onLeave);
			if (raf) {
				cancelAnimationFrame(raf);
			}
		};
	}, []);

	return (
		<div ref={ref} className="tilt" style={style}>
			{children}
		</div>
	);
}
