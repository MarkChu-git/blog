import type { CSSProperties } from "react";

import { Cat } from "../Cat";
import { SEAT, wall, type Block } from "../keys";

const place = ({ x, y, w, h }: Block) => ({ "--x": x, "--y": y, "--w": w, "--h": h });

/** How far a key is from the cat, in cells: the wall assembles outwards from it. */
const distance = (b: Block) =>
	Math.round(
		Math.hypot(b.x + b.w / 2 - (SEAT.x + SEAT.w / 2), b.y + b.h / 2 - (SEAT.y + SEAT.h / 2)),
	);

/**
 * A wall of keys with the cat in one of the places, who can be pulled out and thrown
 * (src/scripts/cat.ts). A key gives way under the pointer and comes back slowly. These keys are CSS
 * (global.css, "Keys"); where there is a graphics card, src/scripts/wall.ts covers them with the
 * same wall as a lit scene. Decoration only.
 */
export function Wall({ seed }: { seed: string }) {
	return (
		<div className="wall" aria-hidden="true">
			<div className="wall-face">
				{wall(seed).map((key) => (
					<span
						key={`${key.x}-${key.y}`}
						className={`key key--${key.tone} wall-key`}
						style={{ ...place(key), "--i": distance(key) } as CSSProperties}
					/>
				))}
				<span className="wall-key wall-seat" style={place(SEAT) as CSSProperties} />
			</div>
			<div className="wall-key wall-cat" style={place(SEAT) as CSSProperties}>
				<Cat size="100%" toy />
			</div>
		</div>
	);
}
