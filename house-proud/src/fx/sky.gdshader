shader_type sky;
render_mode use_quarter_res_pass;
uniform sampler2D pic : filter_linear, repeat_enable; // upper half of the sky, the sun in the middle
uniform float sun_az = 0.0; // radians clockwise from north
uniform float k = 1.0;
uniform vec3 low = vec3(0.5);
uniform vec3 fog = vec3(0.5); // what far things fade into
uniform float thick = 0.0;
void sky() {
	float az = atan(EYEDIR.x, -EYEDIR.z); float v = acos(clamp(EYEDIR.y, -1.0, 1.0)) / (PI * 0.5); vec2 u = vec2((az - sun_az) / TAU + 0.5, clamp(v, 0.001, 0.999));
	vec3 c = textureLod(pic, u, 0.0).rgb; if (EYEDIR.y < 0.0) c = mix(c, low, smoothstep(0.0, -0.05, EYEDIR.y)); c = mix(c, fog, thick * (1.0 - smoothstep(0.02, 0.55, EYEDIR.y))); COLOR = c * k;
}
