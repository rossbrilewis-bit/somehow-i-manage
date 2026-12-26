shader_type spatial;
render_mode cull_disabled, diffuse_burley, specular_schlick_ggx;
#include "bake.gdshaderinc"
// Opal glass and the faces of downlights. lamp: rgb colour of the light, a how bright.
uniform float bright = 1.0;
instance uniform vec4 tint : source_color = vec4(1.0, 1.0, 1.0, 0.0);
instance uniform vec4 lamp : source_color = vec4(0.0);
instance uniform float picked = 0.0;
varying vec3 wn0;
void vertex() { vec3 be, bd; bake_fetch(VERTEX_ID, be, bd); bake_e = be; bake_d = bd; wn0 = normalize(MODEL_NORMAL_MATRIX * NORMAL); }
void fragment() {
	ALBEDO = vec3(0.86, 0.85, 0.83); ROUGHNESS = 0.12; vec3 n = normalize(wn0); IRRADIANCE = vec4(bake_light(n, n) * expo, 1.0);
	float edge = clamp(dot(normalize(NORMAL), VIEW), 0.0, 1.0); EMISSION = lamp.rgb * lamp.a * lamp_glow * bright * (0.72 + 0.28 * edge) * expo + vec3(0.95, 0.72, 0.35) * picked * 0.05;
}
#include "res://src/fx/sunlight.gdshaderinc"
