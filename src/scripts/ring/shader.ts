/**
 * The focus ring of a lens, seen from the front: a cylinder that stands upright, as wide as the
 * canvas. One unit is one CSS pixel; x goes right from the middle, y down from the top, z towards
 * the reader. From the top down: the barrel, which stands still and carries the pink index; the
 * scale with its marks and dates; the grip.
 *
 * There is nothing to model: each pixel knows its angle on the cylinder, and with it which part of
 * the turned ring is there. What makes it metal is what it reflects, two long lights of a studio
 * and one overhead, and the ribs of the grip carry these through as they go by.
 */
export const vertex = /* glsl */ `#version 300 es
in vec2 position;
void main() {
	gl_Position = vec4(position, 0.0, 1.0);
}
`;

export const fragment = /* glsl */ `#version 300 es
precision highp float;

uniform vec2 uSize;       // of the canvas
uniform float uScale;     // drawn pixels for one of them
uniform float uTurned;    // how far the ring is turned, along its rim
uniform float uMark;      // from one mark to the next
uniform float uLast;      // how many marks the scale has
uniform vec4 uParts;      // where the scale and the grip begin and end: scale, scale, grip, grip
uniform sampler2D uDates; // the dates as they lie on the rim, one after the other
uniform vec4 uDatesAt;    // where they start and how long they are, the same downwards
uniform vec3 uInk;
uniform vec3 uAccent;
uniform vec4 uLamp;       // place, and how strong it is
uniform vec3 uMetal;      // what the metal scatters
uniform float uShine;     // and what it reflects
uniform vec4 uStudio;     // the light on the left, on the right, overhead, from everywhere
uniform float uExposure;

out vec4 color;

const float PI = 3.14159265;

float hash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * 0.1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}

float bump(float x, float middle, float width) {
	float d = (x - middle) / width;
	return exp(-d * d);
}

/** How much of a pixel lies between two edges, whatever its size. */
float between(float x, float from, float to, float soft) {
	return smoothstep(from - soft, from + soft, x) * smoothstep(to + soft, to - soft, x);
}

/** The slope of an edge that is rounded over some pixels: -1 facing up, 1 facing down. */
float edges(float y, float from, float to, float round_) {
	float up = clamp((from + round_ - y) / round_, 0.0, 1.0) * step(from, y);
	float down = clamp((y - to + round_) / round_, 0.0, 1.0) * step(y, to);
	return down * down - up * up;
}

vec3 film(vec3 x) {
	return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

/** What is reflected from a direction. The metal was turned on a lathe, so light is drawn out along
    the axis: only how far a light is to the side counts, not how high. */
float studio(vec3 r, float rough) {
	float side = atan(r.x, max(r.z, 0.0) + 0.15);
	// Each light is a tube in a wide, dim frame.
	float left = 0.75 * bump(side, -0.86, 0.06 + rough * 0.3) + 0.3 * bump(side, -0.8, 0.5);
	float right = 0.75 * bump(side, 1.05, 0.03 + rough * 0.25) + 0.25 * bump(side, 1.0, 0.45);
	float over = smoothstep(0.15, 0.95, -r.y);
	return uStudio.x * left + uStudio.y * right + uStudio.z * over + uStudio.w * (0.6 - 0.4 * r.y);
}

vec4 surface(vec2 at, float soft) {
	float radius = uSize.x * 0.5;
	float s = at.x / radius;
	if (abs(s) > 0.999) {
		return vec4(0.0);
	}
	float angle = asin(s);
	float facing = cos(angle);
	// Along the rim, and how much of the rim is in one pixel.
	float rim = angle * radius + uTurned;
	float wide = soft / max(facing, 0.05);

	float isScale = between(at.y, uParts.x, uParts.y, soft);
	float isGrip = between(at.y, uParts.z, uParts.w, soft);
	float isBarrel = 1.0 - smoothstep(uParts.x - 1.5 - soft, uParts.x - 1.5 + soft, at.y);
	float isGap = 1.0 - max(isScale, max(isGrip, isBarrel));

	float across = 0.0; // the slope of the surface along the rim
	float down = edges(at.y, uParts.x, uParts.y, 2.5) * isScale
		+ edges(at.y, uParts.z, uParts.w, 4.0) * isGrip
		+ edges(at.y, -100.0, uParts.x - 1.5, 2.0) * isBarrel;
	float open = 1.0 - isGap * 0.92;
	float rough = 0.3;
	vec3 metal = uMetal;
	float shine = uShine;

	// The grip: ribs with a rounded back, one for each mark.
	float turn = rim / uMark;
	float rib = (fract(turn) - 0.5) * 2.0; // -1 to 1 over one of them
	float seen = smoothstep(0.55, 0.2, wide / uMark); // too narrow to be drawn, they are their average
	float back = abs(rib) / 0.7;
	float slope = back < 1.0 ? sign(rib) * pow(back, 3.0) * 0.95 : -sign(rib) * 0.25;
	float valley = smoothstep(0.62, 0.86, abs(rib));
	across += slope * isGrip * seen;
	open *= 1.0 - isGrip * mix(0.3, valley * 0.86, seen);
	// The ends of the ribs run out before the edge.
	rough = mix(rough, 0.34, isGrip);

	// The scale: lines cut into it, and the dates.
	float n = floor(turn + 0.5);
	float off = (turn - n) * uMark;
	bool isPart = n > -0.5 && n < uLast + 0.5;
	bool isMajor = isPart && mod(n + 0.5, 12.0) < 1.0;
	float top = uParts.x + 5.0;
	float long_ = isMajor ? 13.0 : 7.0;
	float half_ = isMajor ? 0.75 : 0.5;
	float line = smoothstep(half_ + wide, half_ - wide, abs(off)) * between(at.y, top, top + long_, soft);
	line *= isPart ? (isMajor ? 1.0 : 0.62) : 0.28;
	vec2 there = vec2((rim - uDatesAt.x) / uDatesAt.y, (at.y - uDatesAt.z) / uDatesAt.w);
	float text = 0.0;
	float lip = 0.0;
	if (there.x > 0.0 && there.x < 1.0 && there.y > 0.0 && there.y < 1.0) {
		vec2 px = vec2(wide, soft) / uDatesAt.yw;
		text = textureGrad(uDates, there, vec2(px.x, 0.0), vec2(0.0, px.y)).r;
		lip = max(0.0, text - textureGrad(uDates, there - vec2(0.0, 0.9 / uDatesAt.w), vec2(px.x, 0.0), vec2(0.0, px.y)).r);
	}
	float ink = max(line, text) * isScale;

	// The index is filled with enamel, and stands still.
	float index = between(at.x, -1.0, 1.0, soft) * smoothstep(uParts.x - 17.0, uParts.x - 16.0, at.y) * isBarrel;

	// Turned on a lathe: fine rings, each a little different.
	float lathe = hash(vec2(floor(at.y * 2.0), 3.0)) - 0.5;
	down += lathe * 0.05 * (1.0 - isGrip);

	vec3 round_ = vec3(s, 0.0, facing);
	vec3 along = vec3(facing, 0.0, -s);
	vec3 normal = normalize(round_ + along * across + vec3(0.0, down, 0.0));
	vec3 view = normalize(vec3(0.0, -0.12, 1.0));
	vec3 mirrored = reflect(-view, normal);

	// The lamp that follows the pointer.
	vec3 p = vec3(at.x, at.y, (facing - 1.0) * radius);
	vec3 to = uLamp.xyz - p;
	float far = length(to);
	to /= far;
	float reach = uLamp.w * 1e4 / (far * far + 9e3);
	float lit = max(dot(normal, to), 0.0);
	vec3 h = normalize(to + view);
	// Drawn out along the axis like every light here.
	vec3 flat_ = normalize(vec3(h.x, mix(h.y, normal.y, 0.7), h.z));
	float glint = pow(max(dot(normal, flat_), 0.0), 60.0);

	float fresnel = shine + (1.0 - shine) * pow(1.0 - max(dot(normal, view), 0.0), 5.0) * 0.6;
	float sky = uStudio.w * (0.7 - 0.3 * normal.y) + uStudio.x * 0.25 * max(-normal.x * 0.8 + normal.z * 0.4, 0.0);
	vec3 sum = metal * (sky + reach * lit) * open;
	// The scale is blasted, so that it can be read when a light lies on it.
	float seenLight = studio(mirrored, rough) * (1.0 - 0.35 * isScale) + reach * glint * 1.4;
	sum += fresnel * seenLight * open * vec3(0.96, 1.0, 1.08);

	// Paint in the cuts does not shine, and lies a little deeper.
	vec3 paint = uInk * (0.55 + 0.45 * facing) * (1.0 - lip * 0.35);
	paint *= smoothstep(0.05, 0.75, facing);
	vec3 enamel = uAccent * 1.05 + 0.12 * bump(at.x, -0.4, 0.5);
	sum = pow(film(sum * uExposure), vec3(1.0 / 2.2));
	sum = mix(sum, pow(paint, vec3(1.0 / 2.2)), ink * smoothstep(0.0, 0.6, facing));
	sum = mix(sum, pow(enamel, vec3(1.0 / 2.2)), index);

	// It comes out of the page and goes back into it: at the sides, and the barrel at the top.
	float there_ = smoothstep(0.1, 0.62, facing) * smoothstep(0.0, uParts.x - 4.0, at.y);
	there_ = max(there_, index);
	there_ *= 1.0 - smoothstep(uParts.w - soft, uParts.w + soft, at.y);
	return vec4(sum, 1.0) * there_;
}

void main() {
	vec2 at = vec2(gl_FragCoord.x, uSize.y * uScale - gl_FragCoord.y) / uScale;
	at.x -= uSize.x * 0.5;
	// Four places in the pixel: the ribs at the sides are narrower than one.
	float step_ = 1.0 / uScale;
	vec4 sum = vec4(0.0);
	for (int i = 0; i < 4; i++) {
		vec2 off = vec2(float(i) * 0.25 - 0.375, (i & 1) == 0 ? -0.2 : 0.2);
		sum += surface(at + off * step_, 0.4 * step_);
	}
	color = sum / 4.0;
	float noise = hash(gl_FragCoord.xy) + hash(gl_FragCoord.xy + 17.0) - 1.0;
	color.rgb += noise / 255.0 * color.a;
}
`;
