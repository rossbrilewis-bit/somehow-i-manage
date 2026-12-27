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
varying vec3 wp; varying vec2 lp;
uniform sampler2D w0 : filter_linear, repeat_disable; // how near the shore is, close to the house and further off
uniform sampler2D w1 : filter_linear, repeat_disable;
uniform vec4 b0 = vec4(0.0, 0.0, 900.0, 0.0); // middle and size of each; the last: is there one
uniform vec4 b1 = vec4(0.0, 0.0, 7200.0, 0.0);
uniform float surf = 0.1; // 0 a pond, 1 an ocean beach
uniform vec3 shoal = vec3(0.022, 0.080, 0.080);
vec2 h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
vec3 gn(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), du = 30.0 * f * f * (f * (f - 2.0) + 1.0); vec2 a = h2(i) * 2.0 - 1.0, b = h2(i + vec2(1.0, 0.0)) * 2.0 - 1.0, c = h2(i + vec2(0.0, 1.0)) * 2.0 - 1.0, d = h2(i + 1.0) * 2.0 - 1.0; float A = dot(a, f), B = dot(b, f - vec2(1.0, 0.0)), C = dot(c, f - vec2(0.0, 1.0)), D = dot(d, f - 1.0); return vec3(A + u.x * (B - A) + u.y * (C - A) + u.x * u.y * (A - B - C + D), a + u.x * (b - a) + u.y * (c - a) + u.x * u.y * (a - b - c + d) + du * (u.yx * (A - B - C + D) + vec2(B, C) - A)); }
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; lp = VERTEX.xz; }
float shore() { vec2 a = (lp - b0.xy) / b0.z + 0.5, b = (lp - b1.xy) / b1.z + 0.5; if (b0.w > 0.5 && all(greaterThan(a, vec2(0.01))) && all(lessThan(a, vec2(0.99)))) return (1.0 - texture(w0, a).r) * 60.0; if (b1.w > 0.5 && all(greaterThan(b, vec2(0.0))) && all(lessThan(b, vec2(1.0)))) return (1.0 - texture(w1, b).r) * 240.0; return 240.0; } /* metres to land */
void fragment() {
	vec3 V = CAMERA_POSITION_WORLD - wp; float d = length(V); V /= d; vec2 g = vec2(0.0); float t = clock;
	float px = d * 0.0006 / max(0.03, V.y); // how much water one point of the screen covers
	vec2 dirs[5] = vec2[](vec2(0.8, 0.6), vec2(-0.5, 0.86), vec2(0.96, -0.28), vec2(0.2, 0.98), vec2(-0.9, 0.4)); float len[5] = float[](46.0, 19.0, 7.5, 3.1, 1.3); float amp[5] = float[](0.010, 0.018, 0.030, 0.040, 0.045); float left = 0.0;
	for (int i = 0; i < 5; i++) { float k = 1.0 - smoothstep(0.2, 1.0, px / len[i]); vec2 q = wp.xz / len[i] + dirs[i] * t * (0.10 + 0.09 * float(i)); if (k > 0.0) g += gn(q).yz * amp[i] * k; left += amp[i] * amp[i] * (1.0 - k); }
	float gust = smoothstep(-0.35, 0.45, gn(wp.xz / 900.0 + t * 0.004).x + 0.6 * gn(wp.xz / 260.0).x); g *= chop * mix(0.35, 1.2, gust); left = sqrt(left) * chop * mix(0.4, 1.3, gust);
	vec3 n = normalize(vec3(-g.x, 1.0, -g.y)); vec3 r = reflect(-V, n); r.y = abs(r.y) + left * 1.1; r = normalize(r); float f = 0.02 + 0.98 * pow(1.0 - max(0.0, dot(n, V)), 5.0); f = min(f, 0.85 - left);
	vec2 u = vec2((atan(r.x, -r.z) + turn) / TAU + 0.5, acos(clamp(r.y, -1.0, 1.0)) / PI); vec3 e = textureLod(env, u, clamp(left * 18.0, 0.0, 3.0)).rgb;
	vec3 h = normalize(V + sun_dir); float a = 0.0006 + left * left * 2.0 + 0.0008; float nh = max(0.0, dot(n, h)), D = a / (3.14159 * pow(nh * nh * (a - 1.0) + 1.0, 2.0)); float sh = shore(); vec3 dp = mix(shoal, deep, smoothstep(0.0, 18.0 + 60.0 * surf, sh)); float foam = 0.0; if (surf > 0.0 && sh < 239.0) { float wob = gn(lp / 37.0).x * 9.0 + gn(lp / 11.0).x * 3.0, reach = 10.0 + 95.0 * surf; float ph = (sh + wob * min(1.0, surf * 2.0)) / (9.0 + 17.0 * min(surf, 1.0)) + t * 0.055; float bar = fract(ph), id = floor(ph); float gap = gn(vec2(id * 7.3, 0.0) + lp / 90.0).x; float br = smoothstep(0.62, 0.97, bar) * (1.0 - smoothstep(0.97, 1.0, bar)) * smoothstep(-0.25, 0.2, gap + 0.15 * surf); float lace = smoothstep(-0.25, 0.35, gn(lp / 2.3 + vec2(t * 0.05)).x + 0.6 * gn(lp / 0.9).x * (1.0 - smoothstep(80.0, 300.0, d))); foam = br * (1.0 - smoothstep(reach * 0.55, reach, sh)) * mix(0.5, 1.0, lace) * min(1.0, surf * 1.6 + 0.15); foam = max(foam, (1.0 - smoothstep(0.6, 2.5 + 7.0 * surf, sh + wob * 0.35)) * lace * min(0.9, 0.35 + surf)); } vec3 c = dp * (sky_col + sun_col * max(0.0, sun_dir.y)) * 1.6 * (1.0 - f) + e * f + sun_col * min(D * f * 0.5, 60.0) * step(0.02, sun_dir.y);
	c = mix(c, vec3(0.80) * (sun_col * max(0.0, sun_dir.y) + sky_col), foam);
	float hz = 1.0 - exp(-d / haze_far); ALBEDO = mix(c, haze, hz) * out_k;
}
