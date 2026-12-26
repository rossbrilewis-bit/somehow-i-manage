#include "glow.h"
#include <godot_cpp/core/class_db.hpp>
#include <godot_cpp/godot.hpp>
static void on(ModuleInitializationLevel l) { if (l == MODULE_INITIALIZATION_LEVEL_SCENE) GDREGISTER_CLASS(Glow); }
static void off(ModuleInitializationLevel) {}
extern "C" GDExtensionBool GDE_EXPORT glow_init(GDExtensionInterfaceGetProcAddress a, const GDExtensionClassLibraryPtr b, GDExtensionInitialization *c) { GDExtensionBinding::InitObject o(a, b, c); o.register_initializer(on); o.register_terminator(off); o.set_minimum_library_initialization_level(MODULE_INITIALIZATION_LEVEL_SCENE); return o.init(); }
