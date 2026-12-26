#include "glow.h"
int Glow::add_tex(Ref<Image>) { return 0; }
void Glow::set_mat(int, Dictionary) {}
void Glow::photo(Transform3D, float, int, int, int, float, float) {}
float Glow::photo_done() const { return 1; }
Ref<Image> Glow::photo_image(float, Ref<Image>) { return Ref<Image>(); }
