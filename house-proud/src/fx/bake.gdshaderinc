// Light worked out by the tracer: one value for each corner of the mesh, kept in a wide picture. a: before, b: now.
global uniform highp sampler2D bake_a : filter_nearest, repeat_disable;
global uniform highp sampler2D bake_b : filter_nearest, repeat_disable;
global uniform highp sampler2D bake_da : filter_nearest, repeat_disable;
global uniform highp sampler2D bake_db : filter_nearest, repeat_disable;
global uniform float bake_mix;
global uniform float lamp_glow;
global uniform vec3 balance; // white balance for the light indoors
global uniform float bal; // how far the view outside is toned down
global uniform float expo; // the camera's exposure, applied here so that everything stays in range
instance uniform int bake_at = -1;
instance uniform vec3 bake_flat = vec3(0.2); // light for things that are not in the bake
varying vec3 bake_e;
varying vec3 bake_d;
void bake_fetch(int id, out vec3 e, out vec3 d) {
	if (bake_at < 0) { e = bake_flat; d = vec3(0.0, 0.3, 0.0); return; }
	int k = bake_at + id; ivec2 c = ivec2(k & 2047, k >> 11);
	e = mix(texelFetch(bake_a, c, 0).rgb, texelFetch(bake_b, c, 0).rgb, bake_mix);
	d = mix(texelFetch(bake_da, c, 0).rgb, texelFetch(bake_db, c, 0).rgb, bake_mix) * 2.0 - 1.0;
}
// n0: the smooth surface, n: with its bumps. Both in the world.
// Photographers take some of the colour out of bounced light; so do we.
vec3 bake_calm() { vec3 e = max(bake_e, vec3(0.0)) * balance; return mix(vec3(dot(e, vec3(0.2126, 0.7152, 0.0722))), e, 0.58); }
vec3 bake_light(vec3 n0, vec3 n) { return bake_calm() * max(0.0, 1.0 + 1.35 * dot(n, bake_d)) / max(0.25, 1.0 + 1.35 * dot(n0, bake_d)); }
// A soft shine from where most of the light comes from.
vec3 bake_shine(vec3 n, vec3 v, float rough, vec3 f0) {
	float l = length(bake_d); if (l < 0.05) return vec3(0.0);
	vec3 d = bake_d / l, h = normalize(d + v); float a = max(rough * rough, 0.09) + (1.0 - l) * 0.5; a *= a;
	float nh = clamp(dot(n, h), 0.0, 1.0), q = nh * nh * (a - 1.0) + 1.0; float vh = clamp(dot(v, h), 0.0, 1.0);
	return bake_calm() * l * clamp(dot(n, d), 0.0, 1.0) * (a / (q * q)) * 0.25 / max(0.1, vh * vh * (rough + 0.5)) * f0;
}
