shader_type spatial;
render_mode cull_disabled, diffuse_burley, specular_schlick_ggx;
#include "bake.gdshaderinc"
// The inside of a cupboard and what stands in it. The colour is written at every corner; its alpha is how much light gets there.
instance uniform float bulb = 0.0; // the little light in a fridge
void vertex() { bake_e = bake_flat; bake_d = vec3(0.0, 0.25, 0.0); }
void fragment() {
	vec3 n = normalize(NORMAL); if (!FRONT_FACING) n = -n; mat3 iv = mat3(INV_VIEW_MATRIX); vec3 w = iv * n; NORMAL = n;
	ALBEDO = COLOR.rgb; ROUGHNESS = 0.55; SPECULAR = 0.3; vec3 li = bake_calm() * COLOR.a * (0.86 + 0.14 * w.y);
	IRRADIANCE = vec4(li * expo, 1.0); EMISSION = COLOR.rgb * bulb * vec3(1.0, 0.98, 0.94) * COLOR.a * 0.42;
}
#include "res://src/fx/sunlight.gdshaderinc"
