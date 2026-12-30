/**
 * The light on a picture that is printed on a keycap: the material of the wall, with a clear coat.
 * Only the light is drawn, white where it is reflected and black where the edge turns away from it;
 * the picture is the page's own, under this, and nobody touches it. One unit is one CSS pixel, from
 * the left upper corner.
 */
export const vertex = /* glsl */ `#version 300 es
in vec2 position;
void main() {
	gl_Position = vec4(position, 0.0, 1.0);
}
`;

export const fragment = /* glsl */ `#version 300 es
precision highp float;

uniform vec2 uSize;
uniform float uScale;  // drawn pixels for one of them
uniform float uRadius; // of the corners
uniform vec2 uLamp;    // where the lamp is, in sizes of the picture

out vec4 color;

const float BEVEL = 5.0;

float hash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * 0.1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}

float box(vec2 p, vec2 half_, float radius) {
	vec2 q = abs(p) - half_ + radius;
	return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}

void main() {
	vec2 half_ = uSize * 0.5;
	vec2 p = vec2(gl_FragCoord.x, uSize.y * uScale - gl_FragCoord.y) / uScale - half_;
	float inside = -box(p, half_, uRadius);
	vec2 step_ = vec2(0.5, 0.0);
	vec2 out_ = vec2(
		box(p + step_.xy, half_, uRadius) - box(p - step_.xy, half_, uRadius),
		box(p + step_.yx, half_, uRadius) - box(p - step_.yx, half_, uRadius)
	);
	out_ /= max(length(out_), 1e-3);

	// The edge is rounded, the face is dished like a real keycap.
	float along = clamp(inside / BEVEL, 0.0, 1.0);
	float slope = pow(1.0 - along, 1.7);
	vec3 n = normalize(vec3(out_ * slope * 1.2 - p / half_ * 0.06 * along, 1.0));

	vec2 lamp = uLamp * uSize - half_;
	vec3 to = vec3(lamp - p, uSize.y * 0.42);
	float far = length(to);
	to /= far;
	float near = 1.0 / (1.0 + pow(far / (uSize.y * 0.9), 2.0));
	vec3 h = normalize(to + vec3(0.0, 0.0, 1.0));
	float nh = max(dot(n, h), 0.0);
	float glow = pow(nh, 22.0) * 0.17 + pow(nh, 260.0) * 0.16;

	// A tall window over there: what is seen of it in the coat is a bright, slanted band with one
	// sharp side.
	vec3 r = reflect(vec3(0.0, 0.0, -1.0), n);
	vec2 seen = p + r.xy / max(r.z, 0.2) * uSize.y - lamp;
	float across = (seen.x + seen.y * 0.36) / uSize.y;
	float band = smoothstep(-0.2, -0.185, across) * smoothstep(0.36, -0.2, across);
	float second = smoothstep(0.42, 0.43, across) * smoothstep(0.5, 0.42, across);
	float sheen = (band * 0.13 + second * 0.07) * (1.0 - 0.45 * smoothstep(-0.5, 0.7, p.y / uSize.y));

	// The edge catches the window above it, and the lamp where it is close.
	float window = max(dot(n, normalize(vec3(-0.45, -0.95, 0.35))) - 0.3, 0.0) * slope;
	float lit = max(dot(out_, normalize(lamp - p + 1e-3)), 0.0) * slope * near;
	float turned = max(dot(out_, normalize(vec2(0.35, 0.9))), 0.0) * slope;
	float light = clamp(glow * along + sheen * along + window * 0.95 + lit * 0.7, 0.0, 0.9);
	float shade = clamp(turned * 0.62 * (1.0 - lit) + 0.4 * smoothstep(1.2, 0.0, inside), 0.0, 0.8);

	float noise = (hash(gl_FragCoord.xy) + hash(gl_FragCoord.xy + 17.0) - 1.0) / 255.0;
	light = max(light + noise, 0.0);
	color = vec4(vec3(light), light + shade * (1.0 - light));
}
`;
