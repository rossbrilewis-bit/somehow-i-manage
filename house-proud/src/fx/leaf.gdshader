shader_type spatial;
render_mode cull_disabled, diffuse_burley, specular_schlick_ggx;
#define LEAF
#include "bake.gdshaderinc"
#include "item_body.gdshaderinc"
#define SHINES_THROUGH
#include "res://src/fx/sunlight.gdshaderinc"
