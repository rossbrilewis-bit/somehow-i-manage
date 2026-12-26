// Sun and moon, worked out with full-size numbers. Godot's own sum uses half-size ones on phones. On an edge that turns away from the camera three of its
// numbers multiply to more than those can hold, and the answer times "in the shade" is not a number: a black dot with a white halo. See CLAUDE.md.
void light() {
	float nl = clamp(dot(NORMAL, LIGHT), 0.0, 1.0), nv = max(dot(NORMAL, VIEW), 0.02); vec3 h = LIGHT + VIEW; h *= inversesqrt(max(dot(h, h), 1e-4)); float nh = clamp(dot(NORMAL, h), 0.0, 1.0), lh = clamp(dot(LIGHT, h), 0.0, 1.0); vec3 lit = LIGHT_COLOR * ATTENUATION;
	float g = 2.0 * lh * lh * ROUGHNESS - 0.5, a1 = 1.0 - nv, a2 = 1.0 - nl; float d = (1.0 + g * a1 * a1 * a1 * a1 * a1) * (1.0 + g * a2 * a2 * a2 * a2 * a2) * nl * 0.3183;
	DIFFUSE_LIGHT += lit * d;
#ifdef SHINES_THROUGH
	DIFFUSE_LIGHT += lit * (0.3183 - d) * BACKLIGHT;
#endif
	if (nl > 0.0) { float a = max(ROUGHNESS * ROUGHNESS, 0.004), k = a / max(1.0 - nh * nh * (1.0 - a * a), 1e-6), v = 0.5 / max(mix(2.0 * nl * nv, nl + nv, a), 1e-4), f = 1.0 - lh; vec3 f0 = mix(vec3(0.04 * mix(1.0, 0.25, smoothstep(0.25, 0.6, ROUGHNESS))), ALBEDO, METALLIC); vec3 s = (f0 + (clamp(dot(f0, vec3(16.5)), METALLIC, 1.0) - f0) * f * f * f * f * f) * (k * k * 0.3183 * v * nl); SPECULAR_LIGHT += min(s * lit, vec3(60.0)); }
}
