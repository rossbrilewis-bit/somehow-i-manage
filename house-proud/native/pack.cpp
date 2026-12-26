#include "glow.h"
#include <godot_cpp/core/error_macros.hpp>
#include "astcenc/astcenc.h"
#include <atomic>
#include <cstring>
#include <thread>
#include <vector>
// Turns a picture (RGBA8, with its smaller copies) into ASTC 4x4, which phones draw straight from. Done on the phone, once for each picture,
// so that the game can be shipped with small WebP files.
Ref<Image> Glow::pack(Ref<Image> im, bool colour, int threads) {
	if (im.is_null() || im->get_format() != Image::FORMAT_RGBA8) return im;
	int w = im->get_width(), h = im->get_height(); bool mips = im->has_mipmaps(); PackedByteArray in = im->get_data(), out; const uint8_t *src = in.ptr(); size_t size = 0; int levels = 1;
	for (int a = w, b = h;; a = std::max(1, a / 2), b = std::max(1, b / 2)) { size += (size_t)((a + 3) / 4) * ((b + 3) / 4) * 16; if (!mips || (a == 1 && b == 1)) break; levels++; }
	out.resize(size); uint8_t *dst = out.ptrw(); threads = std::max(1, threads);
	astcenc_config cfg; if (astcenc_config_init(colour ? ASTCENC_PRF_LDR_SRGB : ASTCENC_PRF_LDR, 4, 4, 1, ASTCENC_PRE_FASTEST, 0, &cfg) != ASTCENC_SUCCESS) { ERR_PRINT("picture packer: settings"); return im; }
	astcenc_context *ctx; if (astcenc_context_alloc(&cfg, threads, &ctx) != ASTCENC_SUCCESS) { ERR_PRINT("picture packer: start"); return im; }
	const astcenc_swizzle sw{ASTCENC_SWZ_R, ASTCENC_SWZ_G, ASTCENC_SWZ_B, ASTCENC_SWZ_A}; bool ok = true;
	for (int l = 0, a = w, b = h; l < levels && ok; l++, a = std::max(1, a / 2), b = std::max(1, b / 2)) {
		void *slice = (void *)src; astcenc_image pic{(unsigned)a, (unsigned)b, 1, ASTCENC_TYPE_U8, &slice}; size_t n = (size_t)((a + 3) / 4) * ((b + 3) / 4) * 16;
		std::vector<std::thread> t; std::atomic<bool> bad{false};
		for (int i = 1; i < threads; i++) t.emplace_back([&, i]() { if (astcenc_compress_image(ctx, &pic, &sw, dst, n, i) != ASTCENC_SUCCESS) bad = true; });
		if (astcenc_compress_image(ctx, &pic, &sw, dst, n, 0) != ASTCENC_SUCCESS) bad = true;
		for (auto &x : t) x.join();
		ok = !bad && astcenc_compress_reset(ctx) == ASTCENC_SUCCESS; src += (size_t)a * b * 4; dst += n;
	}
	astcenc_context_free(ctx); return ok ? Image::create_from_data(w, h, mips, Image::FORMAT_ASTC_4x4, out) : im;
}
