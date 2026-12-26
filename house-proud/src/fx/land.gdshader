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
uniform float near_k = 0.0;
uniform float out_k = 1.0; // darker or brighter than the room, as a photographer would balance it
varying vec3 wp;
float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float no(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1.0, 0.0)), f.x), mix(h1(i + vec2(0.0, 1.0)), h1(i + vec2(1.0)), f.x), f.y); }
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	vec3 a = texture(ta, UV).rgb; vec3 n = texture(tn, UV).xyz * 2.0 - 1.0; n = normalize(mat3(MODEL_MATRIX) * vec3(n.x, n.z, n.y)); float lit = dot(texture(ts, UV), tod); float d = length(wp - CAMERA_POSITION_WORLD);
	float l = dot(a, vec3(0.3, 0.6, 0.1)); a = mix(vec3(l), a, 1.12) * 1.05;
	float s = no(wp.xz * 0.004) * 0.5 + no(wp.xz * 0.013) * 0.3 + no(wp.xz * 0.05) * 0.2; float sn = smoothstep(-0.5, 0.5, (wp.y - snow_line + (s - 0.5) * 520.0) / snow_soft); sn *= smoothstep(0.42, 0.72, n.y + (s - 0.5) * 0.25); sn *= 1.0 - smoothstep(0.55, 0.95, l * 0.0);
	a = mix(a, vec3(0.86, 0.89, 0.94), sn);
	vec3 c = a * (sun_col * max(0.0, dot(n, sun_dir)) * lit + sky_col * (0.55 + 0.45 * n.y));
	float f = 1.0 - exp(-d / haze_far * (1.0 - 0.45 * smoothstep(0.0, 1400.0, wp.y))); ALBEDO = mix(c, haze, f) * out_k;
}
