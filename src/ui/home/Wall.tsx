import { Cat } from "../Cat";
import { SEAT, type Block, type Tone } from "../keys";

const place = ({ x, y, w, h }: Block) => ({ "--x": x, "--y": y, "--w": w, "--h": h });

/** How far a key is from the cat, in cells: the wall assembles outwards from it. */
const distance = (b: Block, seat: Block) =>
	Math.round(
		Math.hypot(b.x + b.w / 2 - (seat.x + seat.w / 2), b.y + b.h / 2 - (seat.y + seat.h / 2)),
	);

/**
 * A wall of keys with the cat in one of the places, who can be pulled out and thrown
 * (src/scripts/cat.ts). A key gives way under the pointer and comes back slowly. These keys are CSS
 * (global.css, "Keys"); where there is a graphics card, src/scripts/gpu.ts covers them with the
 * same wall as a lit scene. Decoration only.
 */
export function Wall({
	keys,
	seat = SEAT,
	fit,
}: {
	keys: (Block & { tone: Tone })[];
	/** The cat's place. */
	seat?: Block;
	/** How many cells around the cat have to be in the picture on any screen. */
	fit?: number;
}) {
	return (
		<div
			className="wall"
			aria-hidden="true"
			style={{ "--middle": seat.x + seat.w / 2, "--fit": fit }}
		>
			<div className="wall-face">
				{keys.map((key) => (
					<span
						key={`${key.x}-${key.y}`}
						className={`key key--${key.tone} wall-key`}
						style={{ ...place(key), "--i": distance(key, seat) }}
					/>
				))}
				<span className="wall-key wall-seat" style={place(seat)} />
			</div>
			<div className="wall-key wall-cat" style={place(seat)}>
				<Cat size="100%" toy />
			</div>
		</div>
	);
}
