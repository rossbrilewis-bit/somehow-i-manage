shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, depth_draw_never, shadows_disabled, fog_disabled;
// Flames on a card that turns to the camera. UV2: how far the corner lies from the foot.
global uniform float clock;
global uniform float expo;
instance uniform vec4 lamp : source_color = vec4(0.0);
varying float seed;
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + 1.0), f.x), f.y); }
void vertex() { vec3 o = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; seed = fract(dot(o, vec3(7.1, 3.3, 5.7))) * 17.0; vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), INV_VIEW_MATRIX[2].xyz)); o += r * UV2.x + vec3(0.0, UV2.y, 0.0); POSITION = PROJECTION_MATRIX * VIEW_MATRIX * vec4(o, 1.0); }
void fragment() {
	vec2 p = vec2(UV.x * 2.0 - 1.0, 1.0 - UV.y); float t = clock * 1.6 + seed; p.x += (n2(vec2(p.y * 2.2 - t * 1.3, seed)) - 0.5) * 0.75 * p.y; float a = n2(vec2(p.x * 2.6 + seed, p.y * 2.4 - t * 1.9)) * 0.65 + n2(vec2(p.x * 6.0, p.y * 5.0 - t * 3.1)) * 0.35;
	float w = (0.55 - 0.42 * p.y) * smoothstep(0.0, 0.12, p.y + 0.05); float b = smoothstep(w, w * 0.25, abs(p.x)) * smoothstep(1.0, 0.15, p.y + (1.0 - a) * 0.75); vec3 c = mix(vec3(1.0, 0.16, 0.02), vec3(1.0, 0.62, 0.16), smoothstep(0.15, 0.75, b)); c = mix(c, vec3(1.0, 0.86, 0.55), smoothstep(0.7, 1.0, b));
	ALBEDO = c * b * b * 2.4 * step(0.01, lamp.a) * clamp(expo * 0.02, 0.8, 1.6);
}
