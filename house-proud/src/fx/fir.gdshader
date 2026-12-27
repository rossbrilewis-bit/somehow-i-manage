shader_type spatial;
render_mode unshaded, cull_disabled, fog_disabled;
// A far tree: three upright cards. The instance colour says whether the sun reaches it in the morning, by day, in the evening and at night.
uniform vec4 tod = vec4(0.0, 1.0, 0.0, 0.0);
uniform vec3 sun_dir = vec3(0.0, 1.0, 0.0);
uniform vec3 sun_col = vec3(1.0);
uniform vec3 sky_col = vec3(0.4);
uniform vec3 haze = vec3(0.6, 0.7, 0.85);
uniform float haze_far = 38000.0;
uniform float out_k = 1.0;
global uniform float snowed;
uniform float firs = 0.72; // how many of them are conifers
uniform sampler2D card : filter_linear_mipmap, repeat_disable;
varying vec3 wp; varying vec4 pick; varying float lit; varying vec3 ax;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; pick = INSTANCE_CUSTOM; lit = dot(COLOR, tod); ax = MODEL_MATRIX[3].xyz; }
void fragment() {
	vec4 t = texture(card, vec2(UV.x * 0.5 + (pick.x > firs ? 0.5 : 0.0), UV.y)); if (t.a < 0.4) discard;
	vec3 a = mix(vec3(0.030, 0.050, 0.022), vec3(0.075, 0.090, 0.032), pick.y) * (pick.x > firs ? 1.5 : 1.0) * t.r * 1.6;
	a = mix(a, vec3(0.62, 0.66, 0.72), snowed * smoothstep(0.42, 0.75, t.r) * 0.8);
	vec3 V = normalize(CAMERA_POSITION_WORLD - wp); vec3 n = normalize(vec3(wp.x - ax.x, 0.0, wp.z - ax.z) * 0.6 + V * 1.2 + vec3(0.0, 0.7, 0.0)); float up = 0.45 + 0.55 * (1.0 - UV.y);
	vec3 c = a * (sun_col * max(0.0, dot(n, sun_dir) * 0.8 + 0.12) * lit * up + sky_col * up); ALBEDO = mix(c, haze, 1.0 - exp(-length(wp - CAMERA_POSITION_WORLD) / haze_far)) * out_k;
}
