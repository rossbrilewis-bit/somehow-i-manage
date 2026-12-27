// Works out how light falls in a house. Every corner of every mesh gets the light that reaches it: sky through the windows,
// lamps, and everything that bounces off everything else. Runs on spare processor cores and hands over better and better results.
#pragma once
#include "bvh.h"
#include <atomic>
#include <godot_cpp/classes/ref_counted.hpp>
#include <godot_cpp/classes/image.hpp>
#include <godot_cpp/variant/packed_byte_array.hpp>
#include <godot_cpp/variant/packed_float32_array.hpp>
#include <godot_cpp/variant/packed_int32_array.hpp>
#include <godot_cpp/variant/packed_vector2_array.hpp>
#include <godot_cpp/variant/packed_vector3_array.hpp>
#include <mutex>
#include <godot_cpp/variant/packed_color_array.hpp>
#include <thread>
#include <unordered_map>

using namespace godot;

struct Inst { int mesh = -1; Xf m, inv; V3 tint{1}; float glass = 0; int at = -1; bool on = false, shown = true, bake = true, lit = false, open = false; /* open: stands under the sky */ int mat = -1; Box box; float lift = 1; /* dim rooms get more, see Stage.even */ };
struct Lamp { V3 p; float r; V3 c; V3 dir; float cone; float clear = 0; /* its own bulb and frame stand this close and cast no shadow */ }; // cone: cosine of the half angle, below -1 for every way
struct Portal { V3 c, u, v, n; float area; };
struct Tex { int w = 0, h = 0; std::vector<uint8_t> d; };
struct Mat { int a = -1, n = -1, r = -1; float scale = 1, rough = .6f, metal = 0, nk = 1; V3 col{1}; int kind = 0; V3 recol{-1}; float mask = 0; V3 glow{0}; int world = 0; };

struct Smp { V3 e; V3 d; }; // light, and which way most of it comes from
struct Rng { uint32_t s; float f() { s = s * 747796405u + 2891336453u; uint32_t w = ((s >> ((s >> 28) + 4)) ^ s) * 277803737u; w = (w >> 22) ^ w; return (w >> 8) * (1.f / 16777216.f); } };

class Glow : public RefCounted {
	GDCLASS(Glow, RefCounted)
	std::vector<std::shared_ptr<Mesh>> meshes; std::vector<Inst> inst; Bvh top; std::vector<int> topOf; bool dirty = true;
	std::vector<Lamp> lamps; std::vector<Portal> portals; V3 sunDir, sunCol; float sunR = .0047f;
	int ew = 0, eh = 0; std::vector<V3> env; float envK = 1;
	std::vector<Tex> tex; std::vector<Mat> mats;
	int total = 0, width = 2048; std::vector<std::pair<int, int>> holes;
	// per corner: [0] daylight, [1] lamps
	std::vector<V3> cache[2]; std::vector<Smp> acc[2], out[2]; std::vector<V3> direct[2]; std::vector<float> wsum;
	std::vector<std::thread> pool; std::thread boss; std::atomic<bool> asleep{false}, halt{false}, busy{false}, fresh{false}; std::atomic<int> passNo{0}; std::mutex mu;
	std::vector<Smp> pub[2]; int threads = 2; float msPass = 0;
	// photograph
	int pw = 0, ph = 0, pdone = 0; std::vector<V3> pcol, palb, pnrm; std::vector<float> pdep; std::vector<uint8_t> pout; std::atomic<int> prow{0}; Xf pcam; float pfov = 1; std::atomic<bool> pbusy{false};

	void top_build(); bool closest(V3 o, V3 d, Hit &h) const; V3 vis(V3 o, V3 d, float t, bool sun = false) const; V3 sky(V3 d) const; float portal_pdf(V3 p, V3 d) const;
	void surface(const Hit &h, V3 d, V3 &n, V3 &alb, int base[3], float w[3]) const; V3 look(V3 o, V3 d, int kind, Rng &r) const; void look2(V3 o, V3 d, Rng &r, V3 &day, V3 &lamp) const; std::vector<uint8_t> hid, bur, act; /* the pieces this run works on */ bool foc = false; Box fbox; std::vector<Smp> keep[2]; std::vector<Smp> tight; /* how close other things stand */ template <class T> void spread(std::vector<T> &s); void uncover(std::vector<Smp> &s);
	void pass(int n, int rays, bool first); void job(int passes, int rays, bool warm); template <class F> void each(int n, int grain, F f); void smooth(std::vector<Smp> &s, int turns, float sig);
	struct Pt { V3 p, n; int inst, v; }; std::vector<Pt> pts; void gather(bool choosy); void settle(); void remember(); void blend(std::vector<Smp> &s, const std::vector<Smp> &old); uint64_t look_key(const Inst &i) const;
	struct Was { uint64_t k; Box b; }; std::vector<Was> before; std::vector<Lamp> lamps0; std::vector<Portal> portals0; bool other = true; uint64_t env_key = 0; /* the sky or the sun changed */ std::vector<Smp> mix; /* how much of the new light each corner takes */
	V3 tx(int id, float u, float v) const; void photo_job(int spp); V3 shade_photo(V3 o, V3 d, Rng &r, int depth, V3 *alb, V3 *nrm, float *dep, V3 *first) const;
	int alloc(int n);
	struct Kept { std::vector<V3> e[2]; std::vector<int8_t> d[2]; std::vector<V3> sun; std::vector<float> tight; }; std::unordered_multimap<uint64_t, Kept> store; uint64_t key(const Inst &i) const; std::vector<Box> more_focus; bool with_new = false;

protected:
	static void _bind_methods();

public:
	Glow(); ~Glow();
	void stop(); void clear(); void sleep(bool yes) { asleep = yes; } // the game is not on the screen
	Array read_land(PackedByteArray b, Dictionary s, int start, int side); Array read_model(PackedByteArray b, Array surf, int start);
	int add_mesh(PackedVector3Array p, PackedVector3Array n, PackedVector2Array uv, PackedInt32Array idx, PackedByteArray col); void set_mesh(int id, PackedVector3Array p, PackedVector3Array n, PackedVector2Array uv, PackedInt32Array idx, PackedByteArray col); void free_mesh(int id);
	int add_inst(int mesh, Transform3D xf, bool bake); void free_inst(int id); void move_inst(int id, Transform3D xf); void look_inst(int id, Color tint, float glass, bool shown, int mat); int inst_at(int id) const { return inst[id].at; }
	void set_env(PackedFloat32Array rgb, int w, int h, float k); void set_sun(Vector3 dir, Color c, float k, float r); void set_lamps(PackedFloat32Array a); void set_portals(PackedFloat32Array a);
	int add_tex(Ref<Image> im); void set_mat(int id, Dictionary d);
	void stash(); int unstash(bool empty); PackedInt32Array unlit() const; PackedByteArray save_light(); int load_light(PackedByteArray b); void add_focus(Vector3 lo, Vector3 hi); void focus_new() { stop(); with_new = true; }
	void set_open(int id) { inst[id].open = true; } void set_focus(Vector3 lo, Vector3 hi); void bake(int passes, int rays, bool warm); bool is_busy() const { return busy; } bool take(); int pass_count() const { return passNo; } float pass_ms() const { return msPass; }
	PackedByteArray light_bytes(float day, float lamp); PackedByteArray dir_bytes(float day, float lamp); int rows() const { return (total + width - 1) / width; } int count() const { return total; }
	Dictionary ray(Vector3 o, Vector3 d, float far, int skip); PackedFloat32Array probe(Vector3 p, float day, float lamp, int rays); float plenty = 0; /* so much light needs nothing on top */ static float more(float k, float e, float enough) { return k <= 1.f || enough <= 0 ? k : 1 + (k - 1) / (1 + e * k / enough); }
	void set_lift(int id, float k) { inst[id].lift = k; } void set_plenty(float e) { plenty = e; } float meter(Vector3 p, float day, float lamp, int rays, bool lifted); float view_light(Transform3D cam, float fov, float aspect, float day, float lamp, int rays);
	void photo(Transform3D cam, float fov, int w, int h, int spp, float day, float lamp); bool photo_busy() const { return pbusy; } float photo_done() const; Ref<Image> photo_image(float exposure, Ref<Image> outside); static Ref<Image> grab(Ref<Image> im); static Ref<Image> pack(Ref<Image> im, bool colour, int threads);
	Color view_tint(Transform3D cam, float fov, float aspect, float day, float lamp, int rays); void set_threads(int n) { threads = std::max(1, n); } float pday = 1, plamp = 1;
};
