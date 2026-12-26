shader_type spatial;
render_mode blend_premul_alpha, cull_disabled, depth_draw_never, specular_schlick_ggx, shadows_disabled;
global uniform float expo;
void fragment() { ALBEDO = vec3(0.0); ROUGHNESS = 0.02; METALLIC = 0.0; SPECULAR = 0.5; IRRADIANCE = vec4(vec3(0.6), 1.0); ALPHA = 0.04; PREMUL_ALPHA_FACTOR = 1.0; }
