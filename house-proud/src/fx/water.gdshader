shader_type spatial;
global uniform float clock; // stands still while somebody is decorating, to save the battery
render_mode unshaded, cull_disabled, fog_disabled;
uniform float turn = 0.0; // how far the house was turned on its section
uniform sampler2D env : filter_linear_mipmap, repeat_enable; // the whole view all round, as seen from the house
uniform vec3 deep = vec3(0.012, 0.045, 0.062);
uniform vec3 sun_dir = vec3(0.0, 1.0, 0.0);
uniform vec3 sun_col = vec3(1.0);
uniform vec3 sky_col = vec3(0.4);
uniform vec3 haze = vec3(0.6, 0.7, 0.85);
uniform float haze_far = 38000.0;
uniform float chop = 1.0;
uniform float out_k = 1.0;
varying vec3 wp;
vec2 h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
vec3 gn(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), du = 30.0 * f * f * (f * (f - 2.0) + 1.0); vec2 a = h2(i) * 2.0 - 1.0, b = h2(i + vec2(1.0, 0.0)) * 2.0 - 1.0, c = h2(i + vec2(0.0, 1.0)) * 2.0 - 1.0, d = h2(i + 1.0) * 2.0 - 1.0; float A = dot(a, f), B = dot(b, f - vec2(1.0, 0.0)), C = dot(c, f - vec2(0.0, 1.0)), D = dot(d, f - 1.0); return vec3(A + u.x * (B - A) + u.y * (C - A) + u.x * u.y * (A - B - C + D), a + u.x * (b - a) + u.y * (c - a) + u.x * u.y * (a - b - c + d) + du * (u.yx * (A - B - C + D) + vec2(B, C) - A)); }
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	vec3 V = CAMERA_POSITION_WORLD - wp; float d = length(V); V /= d; vec2 g = vec2(0.0); float t = clock;
	float px = d * 0.0006 / max(0.03, V.y); // how much water one point of the screen covers
	vec2 dirs[5] = vec2[](vec2(0.8, 0.6), vec2(-0.5, 0.86), vec2(0.96, -0.28), vec2(0.2, 0.98), vec2(-0.9, 0.4)); float len[5] = float[](46.0, 19.0, 7.5, 3.1, 1.3); float amp[5] = float[](0.010, 0.018, 0.030, 0.040, 0.045); float left = 0.0;
	for (int i = 0; i < 5; i++) { float k = 1.0 - smoothstep(0.2, 1.0, px / len[i]); vec2 q = wp.xz / len[i] + dirs[i] * t * (0.10 + 0.09 * float(i)); if (k > 0.0) g += gn(q).yz * amp[i] * k; left += amp[i] * amp[i] * (1.0 - k); }
	float gust = smoothstep(-0.35, 0.45, gn(wp.xz / 900.0 + t * 0.004).x + 0.6 * gn(wp.xz / 260.0).x); g *= chop * mix(0.35, 1.2, gust); left = sqrt(left) * chop * mix(0.4, 1.3, gust);
	vec3 n = normalize(vec3(-g.x, 1.0, -g.y)); vec3 r = reflect(-V, n); r.y = abs(r.y) + left * 1.1; r = normalize(r); float f = 0.02 + 0.98 * pow(1.0 - max(0.0, dot(n, V)), 5.0); f = min(f, 0.85 - left);
	vec2 u = vec2((atan(r.x, -r.z) + turn) / TAU + 0.5, acos(clamp(r.y, -1.0, 1.0)) / PI); vec3 e = textureLod(env, u, clamp(left * 18.0, 0.0, 3.0)).rgb;
	vec3 h = normalize(V + sun_dir); float a = 0.0006 + left * left * 2.0 + 0.0008; float nh = max(0.0, dot(n, h)), D = a / (3.14159 * pow(nh * nh * (a - 1.0) + 1.0, 2.0)); vec3 c = deep * (sky_col + sun_col * max(0.0, sun_dir.y)) * 1.6 * (1.0 - f) + e * f + sun_col * min(D * f * 0.5, 60.0) * step(0.02, sun_dir.y);
	float hz = 1.0 - exp(-d / haze_far); ALBEDO = mix(c, haze, hz) * out_k;
}
