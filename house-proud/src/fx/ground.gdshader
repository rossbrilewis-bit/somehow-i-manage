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
uniform vec4 pit[6]; // where pools go into the ground: middle, half width and depth
uniform vec2 pit_turn[6]; // turned by, and whether its corners are round
bool in_pit(vec2 q) { for (int i = 0; i < 6; i++) { if (pit[i].z <= 0.0) continue; vec2 d = q - pit[i].xy; float c = cos(pit_turn[i].x), s = sin(pit_turn[i].x); d = abs(vec2(c * d.x - s * d.y, s * d.x + c * d.y)); vec2 h = pit[i].zw; if (pit_turn[i].y > 0.5) { float r = min(h.x, h.y); if (length(max(d - h + r, vec2(0.0))) < r) return true; } else if (d.x < h.x && d.y < h.y) return true; } return false; }
void vertex() { vec3 be, bd; bake_fetch(VERTEX_ID, be, bd); lamps = bake_lamps(VERTEX_ID); bake_e = be; bake_d = bd; wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	if (in_pit(wp.xz)) discard;
	vec2 q = wp.xz; vec3 a = grass(q, grass_r(q), length(wp - CAMERA_POSITION_WORLD)); ALBEDO = a; ROUGHNESS = 1.0;
	EMISSION = a * (sky_col * out_k + vec3(1.38, 0.95, 0.56) * 1.5 * lamps * expo * step(dot(sky_col, vec3(1.0)), 0.2)); /* after dark the windows light the lawn */
}
void light() { DIFFUSE_LIGHT += sun_col * out_k * max(0.0, dot(NORMAL, LIGHT)) * ATTENUATION; }
