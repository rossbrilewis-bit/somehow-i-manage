shader_type spatial;
render_mode cull_disabled, specular_disabled, ambient_light_disabled;
// Garden plants: twigs and flowers cut out of one picture (leaves.webp), stems and strap leaves in plain colour. UV.x of 2 and more: plain.
// COLOR.rgb the plant's own colour, COLOR.a how much sky gets in there. Lamps in the garden reach it as two numbers, one for its foot and one for its top.
global uniform float clock;
global uniform float wind;
global uniform float expo;
uniform sampler2D leaves : filter_linear_mipmap_anisotropic, repeat_disable;
uniform vec3 sun_dir = vec3(0.0, 1.0, 0.0);
uniform vec3 sun_col = vec3(1.0);
uniform vec3 sky_col = vec3(0.4);
uniform float out_k = 1.0;
instance uniform vec3 low_l = vec3(0.0);
instance uniform vec3 top_l = vec3(0.0);
instance uniform float tall = 1.0;
instance uniform float picked = 0.0;
varying vec3 wn; varying float up; varying vec3 al;
void vertex() {
	vec3 o = MODEL_MATRIX[3].xyz; float h = max(0.0, VERTEX.y); float t = clock * 1.1 + dot(o.xz, vec2(0.21, 0.33)); float g = sin(t) * 0.5 + sin(t * 2.7 + VERTEX.x * 3.0 + VERTEX.z * 2.0) * 0.3 + 0.3;
	VERTEX.xz += vec2(0.8, 0.6) * g * 0.012 * min(h, 2.0) * wind; wn = normalize(mat3(MODEL_MATRIX) * NORMAL); up = clamp(h / max(tall, 0.05), 0.0, 1.0);
}
void fragment() {
	vec3 a = COLOR.rgb;
	if (UV.x < 1.5) { vec4 t = texture(leaves, UV); if ((t.a - 0.42) / max(fwidth(t.a), 0.02) + 0.5 < 0.5) discard; a *= t.rgb * t.rgb * 2.9; }
	al = a; float ao = COLOR.a; vec3 n = normalize(wn); ALBEDO = a; ROUGHNESS = 1.0; NORMAL = normalize((VIEW_MATRIX * vec4(n, 0.0)).xyz);
	EMISSION = a * ((sky_col * (0.72 + 0.28 * n.y) + sun_col * max(0.0, sun_dir.y) * vec3(0.10, 0.12, 0.06) * (1.0 - 0.5 * n.y)) * out_k * mix(0.12, 1.0, ao) + mix(low_l, top_l, up) * expo * (0.45 + 0.55 * ao)) + vec3(0.95, 0.72, 0.35) * picked * 0.04;
}
void light() { /* sunlight also comes through the leaves from behind */
	float d = dot(NORMAL, LIGHT); DIFFUSE_LIGHT += sun_col * out_k * (max(0.0, d) * 0.85 + 0.22 * max(0.0, 0.6 - d) * vec3(1.0, 1.1, 0.45)) * ATTENUATION;
}
