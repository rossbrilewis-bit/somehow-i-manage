shader_type spatial;
render_mode cull_back, specular_disabled, ambient_light_disabled;
// The level grass round the house. The same grass and the same sums as the hillside, and the house throws its shadow on it.
#include "bake.gdshaderinc"
#include "grass.gdshaderinc"
uniform vec3 sun_dir = vec3(0.0, 1.0, 0.0);
uniform vec3 sun_col = vec3(1.0);
uniform vec3 sky_col = vec3(0.4);
uniform float out_k = 1.0;
varying vec3 wp; varying float lamps;
varying vec2 edge; // x: which stripe, y: how far from the rim
void vertex() { edge = UV; vec3 be, bd; bake_fetch(VERTEX_ID, be, bd); lamps = bake_lamps(VERTEX_ID); bake_e = be; bake_d = bd; wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	vec2 q = wp.xz; vec3 a = grass(q, grass_r(q), length(wp - CAMERA_POSITION_WORLD)); a *= mix(1.0, mix(0.84, 1.14, smoothstep(-0.06, 0.06, sin(edge.x * 3.14159))), step(0.0001, abs(edge.x - 0.25))) * vec3(0.94, 1.04, 0.88); ALBEDO = a; ROUGHNESS = 1.0;
	EMISSION = a * (sky_col * out_k + vec3(1.38, 0.95, 0.56) * 1.5 * lamps * expo * step(dot(sky_col, vec3(1.0)), 0.2)); /* after dark the windows light the lawn */
}
void light() { DIFFUSE_LIGHT += sun_col * out_k * max(0.0, dot(NORMAL, LIGHT)) * ATTENUATION; }
