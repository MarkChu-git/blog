# The wall of keys

The walls behind the share cards are stills of this one: after changing the keys, their colours or their light, run `bun scripts/share-walls.ts` and commit them (`src/features/share/AGENTS.md`).

## What it looks like

- **Keys:** the site's one piece of illustration, on the home page and the 404: caps with a lit upper edge in a bed, in four tones named after the painting (fur, slate, milk, nose; milk is the contrasting one in either theme). Their colours are in `wall.css`, "Keys", for the CSS wall and the rendered one.
- **The wall** (`src/features/wall/Wall.tsx`): 24 by 8 cells of keys drawn from the site title, with the cat in one of the places. On the 404 the milk keys are the two fours and the cat is the zero (`missingWall`); `fit` keeps all three in the picture on a phone.

## How it moves

- **Light:** the wall is rendered (`src/features/wall/scene.ts`): keycaps with a rounded bevel, a window and a lamp that follows the pointer, GGX highlights as wide as the light, soft shadows and occlusion marched over the heights of the keys. Faces stay exactly where the CSS keys are (an off-axis projection), so only the seams show depth. Nothing is drawn unless something moves, scrolling included; while it moves it is drawn with fewer pixels and once more, sharp, when it is still, and a slow machine gets fewer again. It loads when idle, only on a page with a wall and only with a graphics card (`failIfMajorPerformanceCaveat` and the driver's name); everyone else, forced colours and print keep the CSS keys. With reduced motion it is one still frame.
- **The wall:** keys are springs: they give way under the pointer at once and come back slowly, a click sends a wave through them, and so does the cat when it lands. Between visits of the pointer the lamp stands still. On a touch screen a finger that rests a moment, or sets out sideways, takes the light and the page stays put; a flick scrolls (`src/features/wall/hold.ts`). The cat stays the untouched image, unlit; it only casts a shadow.
