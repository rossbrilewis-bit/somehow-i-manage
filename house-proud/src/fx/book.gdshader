shader_type spatial;
render_mode cull_back, diffuse_burley, specular_schlick_ggx;
#include "bake.gdshaderinc"
// Books. COLOR: the cover, a: the ink (0 dark, 0.5 cream, 1 gold). UV: where the title is in the picture; x over 2: the edges of the pages; under 0: plain cover.
uniform sampler2D ink : filter_linear_mipmap_anisotropic, repeat_disable;
instance uniform vec4 tint : source_color = vec4(1.0, 1.0, 1.0, 0.0);
instance uniform vec4 lamp : source_color = vec4(0.0);
instance uniform float picked = 0.0;
varying vec3 wn0;
void vertex() { vec3 be, bd; bake_fetch(VERTEX_ID, be, bd); bake_e = be; bake_d = bd; wn0 = normalize(MODEL_NORMAL_MATRIX * NORMAL); }
void fragment() {
	vec3 n = normalize(NORMAL), c = COLOR.rgb; float ro = 0.62, me = 0.0; mat3 iv = mat3(INV_VIEW_MATRIX);
	if (UV.x > 2.0) { float l = UV.x * 2600.0, k = clamp(1.0 - fwidth(l) * 0.8, 0.0, 1.0); c = vec3(0.80, 0.73, 0.60) * (1.0 - 0.16 * k * (0.5 + 0.5 * sin(l)) - 0.06 * sin(UV.x * 410.0)); ro = 0.9; }
	else if (UV.x >= 0.0) { float t = smoothstep(0.25, 0.7, texture(ink, UV).r); vec3 q = COLOR.a > 0.75 ? vec3(0.72, 0.52, 0.24) : COLOR.a > 0.25 ? vec3(0.80, 0.76, 0.66) : vec3(0.035, 0.032, 0.03); c = mix(c, q, t * 0.92); if (COLOR.a > 0.75) { me = t * 0.85; ro = mix(ro, 0.38, t); } }
	ro = bake_soft(ro, n); vec3 w = normalize(wn0); NORMAL = n; ALBEDO = c; IRRADIANCE = vec4(bake_light(w, w) * expo, 1.0); ROUGHNESS = ro; METALLIC = me; SPECULAR = 0.4; EMISSION = vec3(0.95, 0.72, 0.35) * picked * 0.05;
}
#include "res://src/fx/sunlight.gdshaderinc"
