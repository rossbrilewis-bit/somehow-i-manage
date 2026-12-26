shader_type spatial;
render_mode cull_back, specular_disabled, ambient_light_disabled;
// The level grass round the house. The same grass and the same sums as the hillside, and the house throws its shadow on it.
#include "bake.gdshaderinc"
#include "grass.gdshaderinc"
uniform vec3 sun_dir = vec3(0.0, 1.0, 0.0);
uniform vec3 sun_col = vec3(1.0);
uniform vec3 sky_col = vec3(0.4);
uniform float out_k = 1.0;
varying vec3 wp;
void vertex() { vec3 be, bd; bake_fetch(VERTEX_ID, be, bd); bake_e = be; bake_d = bd; wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	vec2 q = wp.xz; vec3 a = grass(q, grass_r(q), length(wp - CAMERA_POSITION_WORLD)); ALBEDO = a; ROUGHNESS = 1.0;
	EMISSION = a * (sky_col * out_k + bake_calm() * expo * lamp_glow * 0.35 * step(dot(sky_col, vec3(1.0)), 0.2)); /* after dark the windows light the lawn */
}
void light() { DIFFUSE_LIGHT += sun_col * out_k * max(0.0, dot(NORMAL, LIGHT)) * ATTENUATION; }
