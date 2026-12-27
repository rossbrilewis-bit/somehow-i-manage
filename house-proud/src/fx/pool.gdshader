shader_type spatial;
render_mode blend_mix, cull_disabled, depth_draw_never, diffuse_burley, specular_schlick_ggx, shadows_disabled;
// Still water in a pool or a tub: ripples, the sky in it, and what lies below. The blue comes from the depth (surface.gdshader, under).
global uniform float clock;
global uniform float bal;
global uniform float expo;
varying vec3 wp;
vec2 h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
vec2 gn(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f); float a = h2(i).x, b = h2(i + vec2(1.0, 0.0)).x, c = h2(i + vec2(0.0, 1.0)).x, d = h2(i + 1.0).x; return du * vec2(mix(b - a, d - c, u.y), mix(c - a, d - b, u.x)); }
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	vec2 p = wp.xz + vec2(0.0, wp.y); float t = clock; vec2 g = gn(p * 1.7 + vec2(t * 0.35, t * 0.22)) * 0.030 + gn(p * 4.3 - vec2(t * 0.55, -t * 0.4)) * 0.022 + gn(p * 9.0 + vec2(-t * 0.8, t * 0.9)) * 0.010;
	mat3 iv = mat3(INV_VIEW_MATRIX); vec3 n0 = normalize(iv * NORMAL); vec3 n = normalize(n0 + vec3(-g.x, 0.0, -g.y)); vec3 v = iv * VIEW; if (dot(n, v) < 0.0) n = -n; NORMAL = normalize((VIEW_MATRIX * vec4(n, 0.0)).xyz);
	float f = 0.02 + 0.98 * pow(clamp(1.0 - max(0.0, dot(n, v)), 0.0, 1.0), 5.0); ALBEDO = vec3(0.03, 0.10, 0.12) * bal; ROUGHNESS = 0.03; METALLIC = 0.0; SPECULAR = 0.5; ALPHA = clamp(0.06 + f, 0.0, 1.0); IRRADIANCE = vec4(vec3(0.2) * expo, 1.0);
}
#include "res://src/fx/sunlight.gdshaderinc"
