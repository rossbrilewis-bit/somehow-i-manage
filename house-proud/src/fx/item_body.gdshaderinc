uniform sampler2D ta : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D tn : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D tr : hint_default_white, filter_linear_mipmap, repeat_enable;
uniform sampler2D weave : hint_default_white, source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D weave_n : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform float weave_w = 0.0;
uniform float weave_k = 0.6;
uniform float sheen = 0.0;
uniform float rough = 1.0;
uniform float metal = 0.0;
uniform float has_r = 0.0;
uniform float has_n = 0.0;
uniform vec3 flat_col : source_color = vec3(1.0);
uniform float main_lum = 0.5;
uniform float glow_k = 1.0;
uniform float whole = 0.0; // 1: the piece has no part marked for colouring, so all of it takes the first colour
uniform float rest_lum = 0.5;
uniform float leafy = 0.0; // 1: a plant. What is green is a leaf, and the rest is the pot
instance uniform vec4 tint : source_color = vec4(1.0, 1.0, 1.0, 0.0);
instance uniform vec4 tint2 : source_color = vec4(1.0, 1.0, 1.0, 0.0); // legs, frames, leaves
instance uniform vec4 tint3 : source_color = vec4(1.0, 1.0, 1.0, 0.0); // lampshades
instance uniform vec4 lamp : source_color = vec4(0.0); // rgb colour of the light, a how bright the shade looks
instance uniform float picked = 0.0;
#ifdef MIRROR
uniform sampler2D refl : filter_linear, repeat_disable;
uniform vec4 area = vec4(0.0);
#endif
varying vec3 op; varying vec3 on; varying vec3 wn0;
void vertex() { vec3 be, bd; bake_fetch(VERTEX_ID, be, bd); bake_e = be; bake_d = bd; op = VERTEX; on = NORMAL; wn0 = normalize(MODEL_NORMAL_MATRIX * NORMAL); }
void fragment() {
	vec4 a = texture(ta, UV); a.rgb *= flat_col; vec3 r = mix(vec3(1.0, rough, metal), texture(tr, UV).rgb * vec3(1.0, rough, metal), has_r);
#ifdef LEAF
	ALPHA = a.a; ALPHA_SCISSOR_THRESHOLD = 0.42; ALPHA_ANTIALIASING_EDGE = 0.3; ALPHA_TEXTURE_COORDINATE = UV * vec2(textureSize(ta, 0));
#endif
	vec3 al = a.rgb; float m = mix(COLOR.r, 1.0 - COLOR.g, whole), l0 = dot(al, vec3(0.2126, 0.7152, 0.0722)), first = COLOR.r; if (leafy > 0.5) { first = 1.0 - smoothstep(-0.02, 0.06, (al.g - max(al.r * 0.96, al.b)) / max(l0, 0.02)); m = first; }
	if (tint.a > 0.0) { float l = dot(al, vec3(0.2126, 0.7152, 0.0722)); float leg = max(smoothstep(2.4, 4.0, l / main_lum), smoothstep(0.4, 0.8, r.b)) * (1.0 - whole); /* steel legs keep their own colour */ al = mix(al, tint.rgb * clamp(l / main_lum, 0.0, 2.2), m * tint.a * (1.0 - leg)); }
	if (tint2.a > 0.0) al = mix(al, tint2.rgb * clamp(l0 / rest_lum, 0.25, 2.0), (1.0 - whole) * (1.0 - first) * (1.0 - COLOR.g) * tint2.a);
	if (tint3.a > 0.0) al = mix(al, tint3.rgb * clamp(l0 / 0.75, 0.4, 1.2), COLOR.g * tint3.a);
	vec3 nm = has_n > 0.5 ? texture(tn, UV).xyz * 2.0 - 1.0 : vec3(0.0, 0.0, 1.0); nm.z = sqrt(max(0.0, 1.0 - dot(nm.xy, nm.xy)));
	vec3 n0 = normalize(NORMAL), ge = normalize(cross(dFdx(VERTEX), dFdy(VERTEX)));
	vec3 n = normalize(TANGENT * nm.x + BINORMAL * nm.y + n0 * nm.z);
#ifdef WEAVE
	vec3 w = abs(on); vec2 q = w.y > w.x && w.y > w.z ? op.xz : (w.x > w.z ? op.zy : op.xy); q /= weave_w;
	vec3 wa = texture(weave, q).rgb; float wl = dot(wa, vec3(0.333)) / 0.5; al *= mix(1.0, wl, m * weave_k);
	vec3 wn = texture(weave_n, q).xyz * 2.0 - 1.0; vec3 ax = w.y > w.x && w.y > w.z ? vec3(1.0, 0.0, 0.0) : (w.x > w.z ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0)), ay = w.y > w.x && w.y > w.z ? vec3(0.0, 0.0, -1.0) : vec3(0.0, 1.0, 0.0);
	n = normalize(n + (VIEW_MATRIX * MODEL_MATRIX * vec4((ax * wn.x + ay * wn.y) * m * weave_k, 0.0)).xyz);
#endif
	NORMAL = n; r.g = bake_soft(r.g, n); mat3 iv = mat3(INV_VIEW_MATRIX); vec3 wn_ = iv * n, w0 = normalize(wn0); if (!FRONT_FACING) w0 = -w0;
	ALBEDO = al * (1.0 + picked * 0.35); ROUGHNESS = r.g; METALLIC = r.b; AO = r.r; SPECULAR = mix(0.5, 0.24, smoothstep(0.25, 0.6, r.g) * (1.0 - r.b));
	vec3 li = bake_light(w0, wn_);
#ifdef LEAF
	li = mix(li, bake_E(), 0.5); BACKLIGHT = al * 0.55;
#endif
	IRRADIANCE = vec4(li * expo, 1.0);
	vec3 V = iv * VIEW; vec3 f0 = mix(vec3(0.04), al, r.b); float occ = clamp(r.r, 0.0, 1.0);
	vec3 em = bake_shine(wn_, V, r.g, f0) * occ;
	if (sheen > 0.0) { float f = pow(clamp(1.0 - abs(dot(wn_, V)), 0.0, 1.0), 3.0); em += li * al * f * sheen * m; }
	if (COLOR.g > 0.1) em += lamp.rgb * lamp.a * lamp_glow * glow_k * mix(0.55 + 0.45 * a.rgb, tint3.rgb * sqrt(tint3.rgb) * 0.8 * (0.55 + 0.45 * l0), tint3.a) * COLOR.g; // the lit shade
#ifdef MIRROR
	vec3 mg = texture(ta, UV).rgb; float gl = (1.0 - smoothstep(0.03, 0.07, max(mg.r, max(mg.g, mg.b)) - min(mg.r, min(mg.g, mg.b)))) * smoothstep(0.2, 0.28, mg.g) * smoothstep(0.9, 0.98, on.z); /* the five models all paint their glass a plain grey */ vec2 ru = (op.xy - area.xy) / (area.zw - area.xy); vec3 rf = texture(refl, vec2(1.0 - ru.x, 1.0 - ru.y)).rgb * 0.93;
	if (gl > 0.0) { ALBEDO *= 1.0 - gl; METALLIC *= 1.0 - gl; SPECULAR *= 1.0 - gl; em *= 1.0 - gl; IRRADIANCE.rgb *= 1.0 - gl; ROUGHNESS = mix(ROUGHNESS, 1.0, gl); em += rf / expo * gl; }
#endif
	EMISSION = em * expo + vec3(0.95, 0.72, 0.35) * picked * 0.05;
}
