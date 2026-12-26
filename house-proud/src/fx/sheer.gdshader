shader_type spatial;
render_mode cull_disabled, diffuse_burley, specular_schlick_ggx, depth_prepass_alpha;
#include "bake.gdshaderinc"
uniform sampler2D weave : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D weave_n : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform vec3 col : source_color = vec3(1.0);
instance uniform vec4 tint : source_color = vec4(1.0, 1.0, 1.0, 0.0);
instance uniform vec4 lamp : source_color = vec4(0.0);
instance uniform float picked = 0.0;
varying vec3 wn0;
void vertex() { vec3 be, bd; bake_fetch(VERTEX_ID, be, bd); bake_e = be; bake_d = bd; wn0 = normalize(MODEL_NORMAL_MATRIX * NORMAL); }
void fragment() {
	vec2 q = UV / 0.30; float w = dot(texture(weave, q).rgb, vec3(0.333)) * 2.0; vec3 c = mix(col, tint.rgb, tint.a); vec3 n = texture(weave_n, q).xyz * 2.0 - 1.0; vec3 m = normalize(TANGENT * n.x * 0.5 + BINORMAL * n.y * 0.5 + NORMAL); NORMAL = m; mat3 iv = mat3(INV_VIEW_MATRIX); vec3 w0 = normalize(wn0); vec3 wm = iv * m; if (!FRONT_FACING) w0 = -w0;
	float f = 1.0 - abs(dot(normalize(NORMAL), VIEW)); ALPHA = clamp(0.50 + 0.38 * f * f + (w - 1.0) * 0.25, 0.0, 1.0); ALBEDO = c * 0.92; BACKLIGHT = c * 0.75; IRRADIANCE = vec4(mix(bake_E(), bake_light(w0, wm), 0.35) * expo, 1.0);
	ROUGHNESS = 0.95; SPECULAR = 0.25; EMISSION = vec3(0.95, 0.72, 0.35) * picked * 0.05;
}
#define SHINES_THROUGH
#include "res://src/fx/sunlight.gdshaderinc"
