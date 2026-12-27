shader_type spatial;
render_mode unshaded, cull_disabled, fog_disabled;
// A landmark on the skyline: pale concrete, a drum of dark glass, lit up at night.
uniform vec4 tod = vec4(0.0, 1.0, 0.0, 0.0);
uniform vec3 sun_dir = vec3(0.0, 1.0, 0.0);
uniform vec3 sun_col = vec3(1.0);
uniform vec3 sky_col = vec3(0.4);
uniform vec3 haze = vec3(0.6, 0.7, 0.85);
uniform float haze_far = 38000.0;
uniform float out_k = 1.0;
varying vec3 wp; varying vec3 wn; varying float glass; varying float up;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; wn = normalize(mat3(MODEL_MATRIX) * NORMAL); glass = UV.x; up = VERTEX.y; }
void fragment() {
	vec3 a = mix(vec3(0.52, 0.51, 0.48), vec3(0.10, 0.13, 0.15), glass); vec3 c = a * (sun_col * max(0.0, dot(normalize(wn), sun_dir)) + sky_col * 0.8);
	c += mix(vec3(0.10, 0.16, 0.42) * smoothstep(60.0, 230.0, up), vec3(0.55, 0.42, 0.24), glass) * 0.06 * tod.w; ALBEDO = mix(c, haze, 1.0 - exp(-length(wp - CAMERA_POSITION_WORLD) / haze_far)) * out_k;
}
