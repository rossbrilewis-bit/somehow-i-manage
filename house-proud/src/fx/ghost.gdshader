shader_type spatial;
render_mode unshaded, cull_disabled, shadows_disabled, fog_disabled;
// A piece that is being moved, as a shadow of itself where it will stand. One dot in four is left out, so it can be seen through without sorting anything.
void fragment() {
	vec2 q = floor(FRAGCOORD.xy); if (mod(q.x, 2.0) > 0.5 && mod(q.y, 2.0) > 0.5) discard;
	vec3 n = normalize(NORMAL) * (FRONT_FACING ? 1.0 : -1.0); vec3 up = normalize((VIEW_MATRIX * vec4(0.0, 1.0, 0.0, 0.0)).xyz); float rim = pow(clamp(1.0 - abs(n.z), 0.0, 1.0), 3.0);
	ALBEDO = mix(vec3(0.004, 0.012, 0.010), vec3(0.018, 0.055, 0.042), clamp(dot(n, up) * 0.5 + 0.5, 0.0, 1.0)) + vec3(0.10, 0.62, 0.45) * rim * 0.35;
}
