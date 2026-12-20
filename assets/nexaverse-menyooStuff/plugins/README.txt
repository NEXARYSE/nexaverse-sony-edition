MENYOO DX12 - Plugins & Scripts Quick-Start Guide (menyooStuff\plugins\)
========================================================================

Want to add your own actions, macros, HUDs, or submenus to Menyoo DX12?
Pick whichever option fits you best:

------------------------------------------------------------------------
OPTION A: ZERO-COMPILE .ms SCRIPTS (30 Seconds -- Notepad Only!)
------------------------------------------------------------------------
No compiler or coding tools needed!
1. Open Notepad and save a plain text file inside:
     menyooStuff\scripts\my_script.ms
2. Paste any commands you want (one per line):
     # My First Menyoo Script
     notify My Script | Hello from Notepad!
     god_mode on
     never_wanted on
     set_time 18 30
     repeat 2
       set_time_scale 0.50
       wait 600
       set_time_scale 1.00
       wait 400
     end
     notify My Script | Done!
3. Press Ctrl + F7 in-game to hot-reload scripts, then open:
     Main Menu -> Scripts & Macros -> my_script.ms
   (See menyooStuff\scripts\demo_stunt_boost.ms for a live example.
    Supported commands: notify, wait, teleport, spawn_vehicle, spawn_ped,
    give_item, equip_item, set_weather, set_time, set_time_scale, god_mode,
    never_wanted, rainbomizer_traffic, rainbomizer_peds, repeat N ... end.)

------------------------------------------------------------------------
OPTION B: NATIVE 64-BIT .dll PLUGINS (Rust or C/C++, SDK v2)
------------------------------------------------------------------------
Drop any compiled 64-bit Windows *.dll into this folder (menyooStuff\plugins\).
Menyoo DX12 auto-loads every *.dll here on startup (when [plugins] enabled = true
in menyooStuff\menyooConfig.ini) and exposes their submenus under:
  Main Menu -> Plugins

Hot-reload / unload anytime without restarting:
  Main Menu -> Plugins -> Reload Plugins  /  Unload All Plugins
Diagnostics log to: menyooStuff\plugins.log  (0.00 ms overhead when empty!)

B1. Build the Rust Template (Recommended -- Safe SDK v2):
  1. Clone https://github.com/joeplenty/menyoo-dx12 and install Rust (https://rustup.rs/).
  2. Edit `examples/hello-plugin/src/lib.rs` (uses `crates/menyoo-plugin-sdk` v2:
     nested submenus, actions/toggles/sliders, world/spawn APIs, 2D HUD overlays).
  3. Build & drop in:
       cargo build --release -p hello-plugin
     Copy `target\release\hello_plugin.dll` -> `menyooStuff\plugins\`.

B2. Build a 25-Line C / C++ Plugin (Zero SDK Dependencies -- C-ABI v2):
  Save as `my_plugin.c` (export `menyoo_plugin_init`; optional `menyoo_plugin_tick`
  and `menyoo_plugin_shutdown`):

    #include <stdint.h>
    #include <stdbool.h>
    #include <stddef.h>

    typedef struct { uint32_t api_version; const char *name, *ver, *author, *desc; } MenyooPluginInfo;
    typedef struct {
        uint32_t api_version, struct_size;
        void     (*log)(uint32_t level, const char* msg);
        void     (*notify)(const char* title, const char* sub, const char* body);
        uint64_t (*game_base)(void);
        uint64_t (*lookup_rva)(const char* key);
        bool     (*safe_read)(uint64_t addr, uint8_t* dst, size_t len);
        bool     (*safe_write)(uint64_t addr, const uint8_t* src, size_t len);
        uint64_t (*local_ped)(void);
        uint64_t (*current_vehicle)(void);
        bool     (*get_player_pos)(float* out_xyz);
        bool     (*teleport_player)(float x, float y, float z);
        uint32_t (*register_submenu)(const char* title, const char* desc);
        uint32_t (*add_action)(uint32_t sub, const char* lbl, const char* desc, void (*cb)(uintptr_t), uintptr_t ud);
        /* Followed by add_toggle, add_slider + 10 SDK v2 callbacks (see crates/menyoo-plugin-sdk/src/lib.rs) */
    } MenyooPluginApi;

    static const MenyooPluginApi* G = NULL;
    static void on_hello(uintptr_t ud) { (void)ud; G->notify("My C Plugin", "Live!", "Hello from C DLL!"); }

    __declspec(dllexport) int32_t menyoo_plugin_init(const MenyooPluginApi* api, MenyooPluginInfo* info) {
        if (!api || api->api_version < 1) return -1;
        G = api;
        if (info) { info->api_version = 2; info->name = "My C Plugin"; info->ver = "1.0"; info->author = "You"; info->desc = "Minimal C plugin"; }
        uint32_t sub = api->register_submenu("My C Plugin", "Custom C/C++ submenu");
        api->add_action(sub, "Say Hello", "Show a live toast", on_hello, 0);
        return 0;
    }

  Compile (x64):
    MSVC:  cl /LD /O2 my_plugin.c
    MinGW: gcc -shared -O2 my_plugin.c -o my_plugin.dll
  Then copy `my_plugin.dll` into `menyooStuff\plugins\` and press Reload Plugins!

SECURITY NOTE: Only load plugin DLLs from authors you trust -- native DLLs run in-process.
