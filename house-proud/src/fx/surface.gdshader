shader_type spatial;
render_mode cull_back, diffuse_burley, specular_schlick_ggx;
#include "bake.gdshaderinc"
// Floors and walls, laid piece by piece at true size. UV is in metres. The same sums are in native/photo.cpp.
uniform sampler2D ta : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D tn : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D tr : hint_default_white, filter_linear_mipmap, repeat_enable;
uniform int pattern = 0;        // 0 none 1 boards 2 herringbone 3 chevron 4 grid 5 half bond 6 hexagon 7 ribs 8 grooved boards 9 chequer 10 wallpaper
uniform vec2 piece = vec2(0.18, 2.0); // width and length of one piece
uniform float gap = 0.0015;
uniform float bevel = 0.002;
uniform float turn = 0.0;       // turns the whole pattern, radians
uniform float tex_w = 1.0;      // real width of the picture
uniform float tex_h = 1.0;
uniform bool grain_x = false;   // the grain in the picture runs across
uniform float vary = 0.08;      // how much one piece differs from the next
uniform vec3 tint : source_color = vec3(1.0);
uniform vec3 tint2 : source_color = vec3(0.1);
uniform vec3 joint : source_color = vec3(0.12, 0.09, 0.07);
uniform float rough_k = 1.0;
uniform float rough_add = 0.0;
uniform float bump = 1.0;
uniform float metal = 0.0;
instance uniform float picked = 0.0;
instance uniform float outside = 0.0;
instance uniform float under = -1000.0; // how high the water stands that this lies in
global uniform float clock;
global uniform float snowed;
varying vec3 wn0; varying vec3 wp0;
// Light that ripples over the floor of a pool
float ripples(vec2 p, float t) { vec2 i = p; float c = 1.0; for (int n = 0; n < 3; n++) { float a = t * (1.0 - 0.35 * float(n)); i = p + vec2(cos(a - i.x) + sin(a + i.y), sin(a - i.y) + cos(a + i.x)); c += 1.0 / length(vec2(p.x / (sin(i.x + a) * 200.0), p.y / (cos(i.y + a) * 200.0)) + 1e-4) * 0.0; c += abs(sin(i.x * 0.9) * cos(i.y * 0.9)); } return pow(clamp(1.35 - c * 0.42, 0.0, 1.0), 3.0); }
float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h2(vec2 p) { return vec2(h1(p + 17.3), h1(p * 1.7 + 71.9)); }
void vertex() { vec3 be, bd; bake_fetch(VERTEX_ID, be, bd); bake_e = be; bake_d = bd; wn0 = normalize(MODEL_NORMAL_MATRIX * NORMAL); wp0 = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	vec2 p = UV; float ct = cos(turn), st = sin(turn); p = mat2(vec2(ct, -st), vec2(st, ct)) * p;
	float w = piece.x, l = piece.y, edge = 1.0; vec2 id = vec2(0.0), c = p, en = vec2(0.0); float rot = 0.0, rib = 0.0, rao = 1.0;
	if (pattern == 1 || pattern == 8) { float r = floor(p.x / w); float o = p.y + h1(vec2(r, 3.0)) * l; float k = floor(o / l); if (pattern == 8) { k = 0.0; o = p.y; } id = vec2(r, k); c = vec2(p.x - r * w, o - k * l); float ex = min(c.x, w - c.x), ey = pattern == 8 ? 1.0 : min(c.y, l - c.y); edge = min(ex, ey); en = ex < ey ? vec2(c.x < w * 0.5 ? -1.0 : 1.0, 0.0) : vec2(0.0, c.y < l * 0.5 ? -1.0 : 1.0); }
	else if (pattern == 2) { float n = floor(l / w + 0.5); vec2 q = p / w, i = floor(q); float d = mod(i.x - i.y, 2.0 * n); vec2 f; if (d < n) { f = vec2(q.x - (i.x - d), q.y - i.y) * w; id = vec2(i.x - d, i.y); c = vec2(f.y, f.x); rot = 1.0; } else { float y0 = i.y - (2.0 * n - 1.0 - d); f = vec2(q.x - i.x, q.y - y0) * w; id = vec2(i.x, y0) + 0.5; c = f; } float ex = min(c.x, w - c.x), ey = min(c.y, n * w - c.y); edge = min(ex, ey); en = ex < ey ? vec2(c.x < w * 0.5 ? -1.0 : 1.0, 0.0) : vec2(0.0, c.y < l * 0.5 ? -1.0 : 1.0); if (rot > 0.5) en = en.yx; }
	else if (pattern == 3) { float W = l * 0.7071; float cx = floor(p.x / W); float lx = p.x - cx * W; float s = mod(cx, 2.0) < 0.5 ? 1.0 : -1.0; float v = (p.y + s * lx) * 0.7071; float k = floor(v / w); id = vec2(cx, k); c = vec2(v - k * w, (lx - s * p.y) * 0.7071); float ex = min(c.x, w - c.x), ey = min(lx, W - lx); edge = min(ex, ey); en = ex < ey ? vec2(s, 1.0) * 0.7071 * (c.x < w * 0.5 ? -1.0 : 1.0) : vec2(lx < W * 0.5 ? -1.0 : 1.0, 0.0); }
	else if (pattern == 4 || pattern == 5 || pattern == 9) { float k = floor(p.y / l); float x = p.x + (pattern == 5 ? mod(k, 2.0) * 0.5 * w : 0.0); float r = floor(x / w); id = vec2(r, k); c = vec2(x - r * w, p.y - k * l); float ex = min(c.x, w - c.x), ey = min(c.y, l - c.y); edge = min(ex, ey); en = ex < ey ? vec2(c.x < w * 0.5 ? -1.0 : 1.0, 0.0) : vec2(0.0, c.y < l * 0.5 ? -1.0 : 1.0); }
	else if (pattern == 6) { vec2 s = vec2(1.0, 1.7320508) * w; vec2 a = mod(p, s) - s * 0.5, b = mod(p - s * 0.5, s) - s * 0.5; vec2 g = dot(a, a) < dot(b, b) ? a : b; id = floor((p - g) / w * 2.0 + 0.5); c = g + w * 0.5; vec2 q = abs(g); float e = max(dot(q, vec2(0.5, 0.8660254)), q.x); edge = w * 0.5 - e; en = q.x > dot(q, vec2(0.5, 0.8660254)) ? vec2(sign(g.x), 0.0) : sign(g) * vec2(0.5, 0.866); }
	else if (pattern == 7) { float r = floor(p.x / w); float x = (p.x / w - r) * 2.0 - 1.0; float f = 1.0 - smoothstep(0.16, 0.5, fwidth(p.x) / w); rib = x * 0.86 * f; rao = mix(0.86, smoothstep(1.0, 0.55, abs(x)) * 0.75 + 0.25, f); }
	vec2 cell = pattern == 0 || pattern == 7 ? vec2(0.0) : h2(id) * vec2(7.0, 11.0); vec2 u = (pattern == 0 || pattern == 7 ? p : c) + cell; vec2 gx = dFdx(p), gy = dFdy(p);
	vec2 s = vec2(1.0 / tex_w, 1.0 / tex_h); if (rot > 0.5) { gx = gx.yx; gy = gy.yx; }
	if (grain_x) { u = u.yx; gx = gx.yx; gy = gy.yx; }
	vec3 al = textureGrad(ta, u * s, gx * s, gy * s).rgb; vec3 nm = textureGrad(tn, u * s, gx * s, gy * s).xyz * 2.0 - 1.0; vec3 r = textureGrad(tr, u * s, gx * s, gy * s).rgb;
	nm.xy = grain_x ? vec2(-nm.y, nm.x) : vec2(nm.x, -nm.y); if (rot > 0.5) nm.xy = nm.yx; nm.xy *= bump; // from the picture's axes to the floor's
	float hv = h1(id + 5.5); vec3 tn_ = tint; if (pattern == 9 && mod(id.x + id.y, 2.0) > 0.5) tn_ = tint2;
	al *= tn_ * (pattern == 0 || pattern == 7 || pattern == 10 ? 1.0 : 1.0 + (hv - 0.5) * 2.0 * vary); float ro = clamp(r.g * rough_k + rough_add, 0.05, 1.0), ao = r.r * rao;
	if (pattern != 0 && pattern != 7 && pattern != 10) { float aa = fwidth(p.x) + fwidth(p.y); float g = gap * 0.5, j = 1.0 - smoothstep(g - aa * 0.4, g + aa * 0.6, edge); j *= clamp(gap / max(gap, aa * 0.7), 0.0, 1.0); al = mix(al, joint, j); ro = mix(ro, 0.85, j); ao *= 1.0 - 0.45 * j; float b = (1.0 - smoothstep(g, g + bevel, edge)) * clamp(bevel / max(1e-4, aa), 0.0, 1.0); nm.xy += en * b * 0.35 * (1.0 - j); }
	if (pattern == 10) { vec3 k = texture(ta, vec2(UV.x, -UV.y) * s).rgb; k = pow(k, vec3(1.0 / 2.2)); al = mix(mix(tint, tint2, k.r), joint, k.g); ro = clamp(rough_k, 0.05, 1.0) - k.g * 0.12; ao = 1.0; float w1 = fract(UV.x / 0.53); float sm = 1.0 - smoothstep(0.0, 0.0012 + fwidth(UV.x) * 0.7, min(w1, 1.0 - w1) * 0.53); al *= 1.0 - 0.05 * sm; nm = vec3((h1(floor(UV * 1400.0)) - 0.5) * 0.05, 0.0, 1.0); } /* printed paper, with the joins between the rolls just showing */
	nm.x += rib; mat2 back = mat2(vec2(ct, st), vec2(-st, ct)); nm.xy = back * nm.xy; nm.z = sqrt(max(0.05, 1.0 - min(0.95, dot(nm.xy, nm.xy))));
	vec3 n = normalize(TANGENT * nm.x + BINORMAL * nm.y + normalize(NORMAL) * nm.z); NORMAL = n; ro = bake_soft(ro, n); mat3 iv = mat3(INV_VIEW_MATRIX); vec3 wn = iv * n, V = iv * VIEW;
	if (wp0.y < under) { float dp = under - wp0.y; float way = dp * (1.0 + 1.0 / max(0.35, V.y)); al *= exp(-way * vec3(0.55, 0.075, 0.045)) * (0.92 + 1.1 * ripples(wp0.xz * 3.1 + wp0.y, clock * 0.8) * smoothstep(0.0, 0.25, dp)); al += vec3(0.0, 0.012, 0.018) * min(way, 3.0); ro = 0.6; }
	if (snowed > 0.0 && outside > 0.5) { float k = smoothstep(0.55, 0.85, normalize(wn0).y) * smoothstep(0.15, 0.4, h1(floor(wp0.xz * 9.0)) * 0.15 + 0.5 * (sin(wp0.x * 2.1 + sin(wp0.z * 1.7)) * 0.5 + 0.5) + 0.3); al = mix(al, vec3(0.80, 0.84, 0.90), k); ro = mix(ro, 0.85, k); }
	float ob = mix(1.0, bal, outside); ALBEDO = al * ob; ROUGHNESS = ro; METALLIC = metal; AO = ao; AO_LIGHT_AFFECT = 0.25; SPECULAR = mix(0.5, 0.24, smoothstep(0.25, 0.6, ro)); /* the sky's blue must not lie over pale matt paint */ vec3 li = bake_light(normalize(wn0), wn); IRRADIANCE = vec4(li * expo, 1.0);
	EMISSION = bake_shine(wn, V, ro, mix(vec3(0.04), al, metal)) * mix(1.0, 0.3, max(metal, 1.0 - smoothstep(0.12, 0.2, ro))) /* glossy things mirror the room itself */ * ao * expo * ob + vec3(0.95, 0.72, 0.35) * picked * 0.04;
}
#include "res://src/fx/sunlight.gdshaderinc"
