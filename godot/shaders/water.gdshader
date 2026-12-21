shader_type spatial;
render_mode blend_mix, depth_draw_never, cull_disabled;
varying vec3 world_pos;
void vertex() {
	world_pos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}
void fragment() {
	float wave = sin(world_pos.x * 1.8 + TIME * 0.7 + sin(world_pos.z * 0.8)) *
		cos(world_pos.z * 1.4 - TIME * 0.6);
	ALBEDO = mix(vec3(0.035, 0.20, 0.21), vec3(0.11, 0.37, 0.36), wave * 0.5 + 0.5);
	ROUGHNESS = 0.22;
	METALLIC = 0.2;
	ALPHA = 0.68;
}
