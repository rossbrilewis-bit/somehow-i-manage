shader_type spatial;
render_mode unshaded, cull_back, fog_disabled;
// A house in the distance: painted walls, a metal roof, windows that are lit at night.
uniform vec4 tod = vec4(0.0, 1.0, 0.0, 0.0);
uniform vec3 sun_dir = vec3(0.0, 1.0, 0.0);
uniform vec3 sun_col = vec3(1.0);
uniform vec3 sky_col = vec3(0.4);
uniform vec3 haze = vec3(0.6, 0.7, 0.85);
uniform float haze_far = 38000.0;
uniform float out_k = 1.0;
global uniform float snowed;
varying vec3 wp; varying vec3 wn; varying vec4 pick; varying float lit; varying vec2 q; varying float roof; varying float hh;
float h1(vec2 p) { vec3 k = fract(vec3(p.xyx) * 0.1031); k += dot(k, k.yzx + 33.33); return fract((k.x + k.y) * k.z); }
void vertex() {
	vec3 s = vec3(length(MODEL_MATRIX[0].xyz), length(MODEL_MATRIX[1].xyz), length(MODEL_MATRIX[2].xyz)); wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; wn = normalize(mat3(MODEL_MATRIX) * (NORMAL / (s * s))); pick = INSTANCE_CUSTOM; lit = dot(COLOR, tod); roof = UV.x; hh = s.y;
	q = vec2(abs(NORMAL.x) > 0.5 ? VERTEX.z * s.z : VERTEX.x * s.x, VERTEX.y * s.y);
}
void fragment() {
	vec3 n = normalize(wn); float w = pick.w; vec3 wall = w < 0.35 ? vec3(0.62, 0.60, 0.55) : w < 0.6 ? vec3(0.13, 0.13, 0.13) : w < 0.8 ? vec3(0.24, 0.15, 0.09) : vec3(0.36, 0.34, 0.31); vec3 a = roof > 0.5 ? mix(pick.rgb, vec3(0.10, 0.105, 0.11), 0.45) : wall; vec3 glow = vec3(0.0); float shine = 0.0;
	if (roof < 0.5) { vec2 g = vec2(2.6, 2.8), c = floor(q / g), f = fract(q / g) * g; float r = h1(c + pick.xy * 91.0); vec2 e = fwidth(q); float in_ = smoothstep(0.35 - e.x, 0.35 + e.x, f.x) * (1.0 - smoothstep(2.2 - e.x, 2.2 + e.x, f.x)) * smoothstep(0.7 - e.y, 0.7 + e.y, f.y) * (1.0 - smoothstep(2.25 - e.y, 2.25 + e.y, f.y)) * step(0.25, r); a = mix(a, vec3(0.03), in_); shine = in_; glow = vec3(1.0, 0.62, 0.28) * in_ * step(0.55, h1(c + pick.yz * 57.0)) * (tod.w * 0.10 + tod.z * 0.25); }
	a = mix(a, vec3(0.82, 0.86, 0.92), snowed * step(0.5, roof));
	vec3 sk = mix(sky_col, vec3(dot(sky_col, vec3(0.2126, 0.7152, 0.0722))), 0.62); a *= 1.0 - 0.45 * step(roof, 0.5) * smoothstep(0.5, 0.0, abs(q.y - 0.66 * hh)) * step(hh, 12.9); /* shade under the eaves */
	vec3 c = a * (sun_col * max(0.0, dot(n, sun_dir)) * lit + sk * (0.55 + 0.45 * n.y)) + sky_col * shine * 0.16 + glow; ALBEDO = mix(c, haze, 1.0 - exp(-length(wp - CAMERA_POSITION_WORLD) / haze_far)) * out_k;
}
