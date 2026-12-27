shader_type spatial;
render_mode unshaded, cull_back, fog_disabled;
// Real ground from the air: photograph, slopes, and which parts the sun reaches at each time of day.
uniform sampler2D ta : source_color, filter_linear_mipmap_anisotropic, repeat_disable;
uniform sampler2D tn : filter_linear_mipmap_anisotropic, repeat_disable;
uniform sampler2D ts : filter_linear, repeat_disable;
uniform sampler2D rock : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform vec4 tod = vec4(0.0, 1.0, 0.0, 0.0);
uniform vec3 sun_dir = vec3(0.0, 1.0, 0.0);
uniform vec3 sun_col = vec3(1.0);
uniform vec3 sky_col = vec3(0.4);
uniform vec3 haze = vec3(0.6, 0.7, 0.85);
uniform float haze_far = 38000.0;
uniform float snow_line = 700.0;
uniform float snow_soft = 260.0;
uniform float near_k = 0.0; // this piece of land has the house on it: real grass there instead of the photograph
uniform float out_k = 1.0; // darker or brighter than the room, as a photographer would balance it
varying vec3 wp;
#include "grass.gdshaderinc"
uniform vec4 pit[6]; // where pools go into the ground: middle, half width and depth
uniform vec2 pit_turn[6]; // turned by, and whether its corners are round
bool in_pit(vec2 q) { for (int i = 0; i < 6; i++) { if (pit[i].z <= 0.0) continue; vec2 d = q - pit[i].xy; float c = cos(pit_turn[i].x), s = sin(pit_turn[i].x); d = abs(vec2(c * d.x - s * d.y, s * d.x + c * d.y)); vec2 h = pit[i].zw; if (pit_turn[i].y > 0.5) { float r = min(h.x, h.y); if (length(max(d - h + r, vec2(0.0))) < r) return true; } else if (d.x < h.x && d.y < h.y) return true; } return false; }
void vertex() {
	wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	if (near_k > 0.0) { /* the same sum as Garden.up */
		vec2 q = abs(wp.xz - pad.xy) - pad.zw; float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0); float y = mix(mix(-0.36, -0.27, smoothstep(-4.0, -0.8, d)), wp.y, smoothstep(0.0, 11.0, d)); VERTEX.y += y - wp.y; wp.y = y;
	}
}
void fragment() {
	if (in_pit(wp.xz)) discard;
	vec3 a = texture(ta, UV).rgb; vec3 n = texture(tn, UV).xyz * 2.0 - 1.0; n = normalize(mat3(MODEL_MATRIX) * vec3(n.x, n.z, n.y)); float lit = dot(texture(ts, UV), tod); float d = length(wp - CAMERA_POSITION_WORLD);
	float l = dot(a, vec3(0.3, 0.6, 0.1)); a = mix(vec3(l), a, 1.12) * 1.05;
	a += vec3(0.030, 0.040, 0.022) * (1.0 - smoothstep(0.0, 0.09, l)); /* woods in the photograph are nearly black */
	float s = no(wp.xz * 0.004) * 0.5 + no(wp.xz * 0.013) * 0.3 + no(wp.xz * 0.05) * 0.2; float sn = smoothstep(-0.5, 0.5, (wp.y - snow_line + (s - 0.5) * 520.0) / snow_soft); sn *= smoothstep(0.42, 0.72, n.y + (s - 0.5) * 0.25); sn *= 1.0 - smoothstep(0.55, 0.95, l * 0.0);
	if (snowed > 0.0) sn = max(sn, snowed * smoothstep(0.50, 0.78, n.y + (s - 0.5) * 0.3) * (0.62 + 0.38 * smoothstep(0.03, 0.12, l)));
	a = mix(a, vec3(0.86, 0.89, 0.94), sn);
	if (near_k > 0.0) { float z = 1.0 - smoothstep(60.0, 320.0, d), gr = smoothstep(0.0, 0.03, a.g - a.r); if (z > 0.0) a *= mix(1.0, (0.55 + 0.9 * no(wp.xz * 0.55 + wp.y * 0.5)) * (0.72 + 0.56 * no(wp.xz * 2.1 + wp.y * 1.7)), z * mix(0.35, 0.9, gr)); /* bushes and stones finer than the photograph */
		float r = grass_r(wp.xz), k = near_k * (1.0 - smoothstep(26.0, 46.0, r));
		if (k > 0.001) { a = mix(a, grass(wp.xz, r, d), k); lit = mix(lit, dot(vec4(1.0), tod), k); n = normalize(mix(n, vec3(0.0, 1.0, 0.0), k * 0.4)); }
		vec2 e = max(abs(wp.xz - pad.xy) - pad.zw, vec2(0.0)); n = normalize(mix(vec3(0.0, 1.0, 0.0), n, smoothstep(0.5, 18.0, length(e)))); /* made level here, so the slopes of the real hillside no longer count */
	}
	vec3 c = a * (sun_col * max(0.0, dot(n, sun_dir)) * lit + sky_col * (0.55 + 0.45 * n.y));
	float f = 1.0 - exp(-d / haze_far * (1.0 - 0.45 * smoothstep(0.0, 1400.0, wp.y))); ALBEDO = mix(c, haze, f) * out_k;
}
