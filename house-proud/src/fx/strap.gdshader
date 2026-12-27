shader_type spatial;
global uniform float clock; // stands still while somebody is decorating, to save the battery
render_mode unshaded, cull_disabled, fog_disabled;
// Leaves out of doors. Sunlight also comes through them from behind. The colour's a: how much sky reaches this part.
uniform vec3 sun_dir = vec3(0.0, 1.0, 0.0);
uniform vec3 sun_col = vec3(1.0);
uniform vec3 sky_col = vec3(0.4);
uniform float out_k = 1.0;
uniform float sway = 0.05;
uniform float shine = 0.2;
uniform vec4 home = vec4(0.0); // lamplight falling out of the windows, and how big the house is
uniform sampler2D twig : filter_linear_mipmap, repeat_disable;
global uniform float wind;
global uniform float snowed;
varying vec3 wn; varying vec3 wp; varying float kind;
void vertex() {
	vec3 o = MODEL_MATRIX[3].xyz; float h = max(0.0, VERTEX.y); float t = clock * 1.1 + dot(o.xz, vec2(0.21, 0.33)) + INSTANCE_CUSTOM.x * 1.5; float g = sin(t) * 0.6 + sin(t * 2.7 + VERTEX.x * 3.0) * 0.3 + 0.35;
	VERTEX.xz += vec2(0.8, 0.6) * g * sway * h * wind; wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; wn = normalize(mat3(MODEL_MATRIX) * NORMAL); COLOR.rgb *= 0.82 + 0.36 * INSTANCE_CUSTOM.y; kind = UV.x > 1.5 ? 1.0 : 0.0;
}
void fragment() {
	vec3 a = COLOR.rgb * 0.36; if (kind > 0.5) { vec4 t = texture(twig, UV - vec2(2.0, 0.0)); float m = clamp(textureQueryLod(twig, UV).x / 4.0, 0.0, 1.0); if (t.a < mix(0.45, 0.33, m)) discard; /* far off the gaps must not eat the leaves */ a *= t.r * 2.15; }
	a = mix(a, vec3(0.70, 0.74, 0.80), snowed * smoothstep(0.35, 0.9, normalize(wn).y) * 0.75);
	vec3 V = normalize(CAMERA_POSITION_WORLD - wp), n = normalize(wn); if (kind < 0.5 && dot(n, V) < 0.0) n = -n;
	float d = dot(n, sun_dir), ao = COLOR.a; vec3 c = a * (sun_col * (max(0.0, d) + max(0.0, -d) * 0.45) * smoothstep(0.0, 0.75, ao) + sky_col * ao * (0.6 + 0.4 * n.y)); c += a * vec3(1.1, 1.2, 0.5) * sun_col * pow(max(0.0, dot(-V, sun_dir)), 4.0) * 0.35 * ao;
	float s = pow(max(0.0, dot(n, normalize(V + sun_dir))), 24.0); c += (sun_col * s * 0.5 + sky_col * 0.12) * shine * ao * 0.5; vec3 to = vec3(0.0, 1.2, 0.0) - wp; float far = max(0.0, length(to.xz) - home.w); float hd = dot(n, normalize(to));
	ALBEDO = c * out_k + a * home.rgb * (0.45 + 0.55 * abs(hd)) * (0.35 + 0.65 * ao) / (1.0 + far * far * 0.22);
}
