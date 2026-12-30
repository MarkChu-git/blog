/**
 * How the wall is lit. One unit is one cell of the wall; x goes right, y down, z towards the
 * reader. The faces of the keys are near z = 0 and the bed they stand in is at z = BED.
 *
 * There are three lights: a wide window up and to the left that never moves, the lamp that follows
 * the pointer, and a studio around it all that only shows as reflections. The first two cast
 * shadows: a ray is walked over the heights of the keys (`uKeys`), so a key that is pressed falls
 * into the shadow of its neighbours. A small horizon search over the same heights darkens the
 * seams.
 */
export const BED = -0.62;

const float = (n: number) => n.toFixed(4);

export const vertex = /* glsl */ `#version 300 es
precision highp float;

in vec3 position; // which corner of the key (x, y), and 1 for the part that moves with the face
in vec4 profile;  // direction out of the corner (x, y), then how far along the bevel (in, up)
in vec4 rect;     // centre and half size
in vec2 key;      // height of the face, material

uniform vec4 uView; // the part of the wall in the picture: left, top, width, height
uniform vec3 uEye;

out vec3 vPosition;
out vec3 vNormal;
out vec2 vLocal;
flat out vec4 vRect;
flat out vec2 vKey;

const float CORNER = 0.13;
const float BEVEL = 0.075;

void main() {
	vec2 inner = max(rect.zw - CORNER, 0.0);
	vec2 at = rect.xy + position.xy * inner + profile.xy * (CORNER - profile.z * BEVEL);
	float z = mix(${float(BED)}, key.x - BEVEL + profile.w * BEVEL, position.z);
	vPosition = vec3(at, z);
	// The bevel is a quarter circle: "in" is 1 - cos, "up" is sin.
	vNormal = vec3(profile.xy * (1.0 - profile.z), profile.w);
	vLocal = (at - rect.xy) / rect.zw;
	vRect = rect;
	vKey = key;

	// Seen through a window at z = 0, so the faces stay where the page has them and only depth moves.
	float w = (uEye.z - z) / uEye.z;
	vec2 seen = uEye.xy + (at - uEye.xy) / w;
	vec2 clip = (seen - uView.xy) / uView.zw * 2.0 - 1.0;
	gl_Position = vec4(clip.x * w, -clip.y * w, -z * 0.5 * w, w);
}
`;

export const fragment = /* glsl */ `#version 300 es
precision highp float;

in vec3 vPosition;
in vec3 vNormal;
in vec2 vLocal;
flat in vec4 vRect;
flat in vec2 vKey;

uniform sampler2D uKeys;     // per cell: the key's centre and half size; below that, its height
uniform vec3 uMaterial[5];   // fur, slate, milk, nose, bed
uniform vec3 uEye;
uniform vec4 uLamp;          // position and size
uniform vec3 uLampColor;
uniform vec4 uWindow;
uniform vec3 uWindowColor;
uniform vec3 uSky;           // light from everywhere
uniform float uStudio;       // strength of the reflections
uniform vec3 uSeat;          // the cat's place: centre and half size
uniform vec4 uCat;           // centre, half size, height over the wall
uniform float uExposure;

out vec4 color;

const float PI = 3.14159265;

float hash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * 0.1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}

float box(vec2 p, vec2 half_, float radius) {
	vec2 q = abs(p) - half_ + radius;
	return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}

/** Distance to the sides of the cat's place, from inside it. */
float sides(vec2 p) {
	return -box(p - uSeat.xy, vec2(uSeat.z), 0.1);
}

/** How far a point is outside the key of its cell, or over the floor and off the sides of the cat's
    place; negative inside. */
float outside(vec3 p) {
	ivec2 cell = ivec2(clamp(floor(p.xy), vec2(0.0), vec2(23.0, 7.0)));
	vec4 rect = texelFetch(uKeys, cell, 0);
	float top = texelFetch(uKeys, cell + ivec2(0, 8), 0).x;
	if (top < ${float(BED)}) {
		return min(p.z - ${float(BED)}, max(sides(p.xy), p.z));
	}
	return max(box(p.xy - rect.xy, rect.zw, 0.13), p.z - top);
}

/** 1 in the light, 0 in shadow; the edge is softer the further away and the wider the light. */
float shadow(vec3 from, vec3 towards, float reach, float width) {
	float lit = 1.0;
	float limit = min(reach, (0.12 - from.z) / max(towards.z, 0.02));
	float t = 0.02;
	for (int i = 0; i < 22; i++) {
		if (t > limit || lit < 0.01) {
			break;
		}
		float d = outside(from + towards * t);
		lit = min(lit, 0.5 + 0.5 * d / (width * t + 0.004));
		t += clamp(d, 0.035, 0.32);
	}
	lit = clamp(lit, 0.0, 1.0);
	// The cat is one more thing in the way: a rounded square at its own height.
	float rise = uCat.w - from.z;
	if (rise > 0.02 && towards.z > 0.0) {
		float far = rise / towards.z;
		if (far < reach) {
			float d = box(from.xy + towards.xy * far - uCat.xy, vec2(uCat.z), 0.34);
			float soft = width * far + 0.03;
			lit *= smoothstep(-soft, soft, d);
		}
	}
	return lit * lit * (3.0 - 2.0 * lit);
}

/** What the keys around a point hide of the sky, summed over eight directions. */
float around(vec3 p) {
	float hidden = 0.0;
	for (int i = 0; i < 8; i++) {
		float a = (float(i) + 0.5) * PI / 4.0;
		vec2 dir = vec2(cos(a), sin(a));
		float horizon = 0.0;
		for (int j = 1; j <= 4; j++) {
			float r = 0.05 * float(j * j);
			vec3 s = vec3(p.xy + dir * r, p.z);
			ivec2 cell = ivec2(clamp(floor(s.xy), vec2(0.0), vec2(23.0, 7.0)));
			vec4 rect = texelFetch(uKeys, cell, 0);
			float top = texelFetch(uKeys, cell + ivec2(0, 8), 0).x;
			float soft = 0.03 + r * 0.45;
			float over = smoothstep(soft, -soft, box(s.xy - rect.xy, rect.zw, 0.13));
			horizon = max(horizon, over * max(top - p.z, 0.0) / length(vec2(r, max(top - p.z, 0.001))));
		}
		hidden += horizon;
	}
	return hidden;
}

/** How much of the sky a point sees over the edges around it. */
float open(vec3 p) {
	float hidden = 0.0;
	vec2 inside = uSeat.z - abs(p.xy - uSeat.xy);
	if (min(inside.x, inside.y) > 0.0 && p.z < -0.5) {
		// On the floor of the cat's place: four long walls, which has an exact answer.
		vec4 d = vec4(inside, 2.0 * uSeat.z - inside);
		vec4 wall = 0.5 - 0.5 * d / sqrt(d * d + p.z * p.z);
		hidden = 8.0 * min(1.0, wall.x + wall.y + wall.z + wall.w);
	} else {
		hidden = around(p);
	}
	float under = uCat.w - p.z;
	float cat = smoothstep(0.55, -0.35, box(p.xy - uCat.xy, vec2(uCat.z), 0.34));
	hidden = hidden / 8.0;
	return (1.0 - hidden * 0.92) * (1.0 - cat * 0.75 / (1.0 + under * under * 5.0));
}

/** One round light: diffuse and a GGX highlight as wide as the light itself. */
vec3 light(vec3 p, vec3 n, vec3 v, vec3 albedo, float rough, vec4 lamp, vec3 tint) {
	vec3 to = lamp.xyz - p;
	float d2 = dot(to, to);
	float d = sqrt(d2);
	vec3 l = to / d;
	float wide = lamp.w / d;
	float diffuse = clamp((dot(n, l) + wide * 0.4) / (1.0 + wide * 0.4), 0.0, 1.0);
	if (diffuse <= 0.0) {
		return vec3(0.0);
	}
	vec3 r = reflect(-v, n);
	vec3 off = dot(to, r) * r - to;
	vec3 near = normalize(to + off * clamp(lamp.w / max(length(off), 1e-4), 0.0, 1.0));
	vec3 h = normalize(near + v);
	float nh = clamp(dot(n, h), 0.0, 1.0);
	float nl = clamp(dot(n, near), 0.0, 1.0);
	float nv = clamp(dot(n, v), 0.05, 1.0);
	float a = rough * rough;
	float a2 = a * a;
	float widened = clamp(a + wide * 0.5, 0.0, 1.0);
	float dd = nh * nh * (a2 - 1.0) + 1.0;
	float spread = a2 / (PI * dd * dd) * (a * a) / (widened * widened);
	float k = a * 0.5;
	float seen = 0.25 / ((nl * (1.0 - k) + k) * (nv * (1.0 - k) + k));
	float fresnel = 0.045 + 0.955 * pow(1.0 - clamp(dot(v, h), 0.0, 1.0), 5.0);
	float fade = 1.0 / (d2 + 1.4);
	return tint * fade * (albedo / PI * diffuse + spread * seen * fresnel * nl);
}

/** The studio: a long softbox over the wall and a dim one at the far side. */
float studio(vec3 p, vec3 r, float rough) {
	float reach = (9.0 - p.z) / max(r.z, 0.08);
	vec2 at = p.xy + r.xy * reach;
	float blur = 0.7 + rough * 5.0;
	float over = box(at - vec2(7.0, -7.5), vec2(11.0, 2.0), 0.6);
	float beside = box(at - vec2(27.0, 6.0), vec2(1.2, 7.0), 0.6);
	return smoothstep(blur, -blur, over) + 0.45 * smoothstep(blur, -blur, beside);
}

vec3 film(vec3 x) {
	return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
	int tone = int(vKey.y + 0.5);
	vec3 albedo = uMaterial[tone];
	vec3 p = vPosition;
	vec3 n = normalize(vNormal);
	vec3 v = normalize(uEye - p);
	bool isBed = tone == 4;

	float rough = isBed ? 0.75 : tone == 2 ? 0.42 : tone == 3 ? 0.42 : 0.5;
	if (!isBed) {
		// The face is dished like a real keycap, and no two are equally smooth.
		float face = smoothstep(0.75, 1.0, n.z);
		vec2 bowl = vLocal * min(vRect.zw, vec2(1.0)) * 0.085;
		n = normalize(n - vec3(bowl * face, 0.0));
		rough += (hash(floor(vRect.xy * 7.0)) - 0.5) * 0.07;
	}

	vec3 from = p + n * 0.012;
	vec3 toLamp = uLamp.xyz - from;
	vec3 toWindow = uWindow.xyz - from;
	float sky = open(p);

	vec3 sum = albedo * uSky * sky * (0.55 + 0.45 * n.z);
	sum += light(p, n, v, albedo, rough, uWindow, uWindowColor)
		* shadow(from, normalize(toWindow), length(toWindow), uWindow.w / length(toWindow));
	sum += light(p, n, v, albedo, rough, uLamp, uLampColor)
		* shadow(from, normalize(toLamp), length(toLamp), uLamp.w / length(toLamp));
	float grazing = 0.045 + 0.955 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
	sum += uStudio * grazing * studio(p, reflect(-v, n), rough) * sky * sky;

	vec3 shown = pow(film(sum * uExposure), vec3(1.0 / 2.2));
	// A dark gradient has fewer steps than pixels: noise under one step hides the bands.
	float noise = hash(gl_FragCoord.xy) + hash(gl_FragCoord.xy + 17.0) - 1.0;
	color = vec4(shown + noise / 255.0, 1.0);
}
`;
