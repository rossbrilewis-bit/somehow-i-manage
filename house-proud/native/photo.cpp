#include "glow.h"
int Glow::add_tex(Ref<Image>) { return 0; }
void Glow::set_mat(int, Dictionary) {}
void Glow::photo(Transform3D, float, int, int, int, float, float) {}
float Glow::photo_done() const { return 1; }
Ref<Image> Glow::photo_image(float, Ref<Image>) { return Ref<Image>(); }

// What the screen shows, as an ordinary picture. The game draws in plain light (hdr_2d), and saving that as it is comes out far too dark.
Ref<Image> Glow::grab(Ref<Image> im) {
	if (im.is_null()) return im; int ch = im->get_format() == Image::FORMAT_RGBAH ? 4 : im->get_format() == Image::FORMAT_RGBH ? 3 : 0; if (!ch) return im;
	static uint8_t *t = nullptr; if (!t) { uint8_t *a = new uint8_t[65536 * 2]; for (int i = 0; i < 65536; i++) { int s = i >> 15, e = (i >> 10) & 31, m = i & 1023; float v = e == 0 ? std::ldexp((float)m, -24) : e == 31 ? 1.f : std::ldexp((float)(m + 1024), e - 25); if (s) v = 0; v = v <= .0031308f ? v * 12.92f : v >= 1 ? 1.f : 1.055f * std::pow(v, 1 / 2.4f) - .055f; float q = v * 255; a[i * 2] = (uint8_t)q; a[i * 2 + 1] = (uint8_t)((q - std::floor(q)) * 255); } t = a; }
	int w = im->get_width(), h = im->get_height(); PackedByteArray in = im->get_data(), out; out.resize(w * h * 3); const uint16_t *p = (const uint16_t *)in.ptr(); uint8_t *o = out.ptrw(); uint32_t r = 1234567;
	for (int i = 0; i < w * h; i++, p += ch, o += 3) { r ^= r << 13; r ^= r >> 17; r ^= r << 5; int d = r & 255; for (int k = 0; k < 3; k++) { int b = t[p[k] * 2]; if (b < 255 && t[p[k] * 2 + 1] > d) b++; o[k] = b; } } // a little noise, so that smooth walls do not show bands
	return Image::create_from_data(w, h, false, Image::FORMAT_RGB8, out);
}
