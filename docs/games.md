# Games in Vela

Status: web spike and proposed Ether contract. The server supplies the owner's original ROM bytes and metadata. Vela runs a bundled, allowlisted libretro core on the client. Plugins contribute catalogue data and declarative pages through the existing plugin surface model.

## Catalogue and launch

Use `Library.media: 'game'` and `Library.experience: 'games'`. The plugin can expose a `system` container and a playable `game` leaf. A flat library can list the leaves directly. The spike uses a flat grid and a detail page on the existing library route. For production, follow Listen's built-in experience documents and expose catalogue data through local `vela.*` sources. Keep the core, ROM grants and save credentials within trusted application code.

The leaf keeps the existing title projection and carries `TitleMedia.game: { platform, players? }`. Use the existing `Title.year` and poster artwork for release year and box art. `players` is the maximum number of local players supported by the title. The prototype wires player one. Save state slots belong to the viewer's game session data. They could later be presented as a `saveState` role on a viewer-only page.

Servers advertise `features.games.platforms`. Vela intersects that list with the locally available cores and browser capabilities. At launch, `POST /titles/:id/rom` declares the supported platform IDs. Ether checks the catalogue, entitlement and platform intersection again before returning a short-lived same-origin ROM grant with platform, byte size and immutable SHA-256 identity. Servers can return an explicit unsupported or unavailable error. Clients without this experience should receive a capability-filtered catalogue.

Like book grants, the ROM URL supports HEAD, single byte ranges, 206 and 416, and a stable ETag for those bytes. The spike fetches the complete original before opening the core. Production should enforce format and per-platform size caps and support resuming a download against the same digest. Grants must expire and be scoped to viewer, file revision and origin. Ether should serve the ROM with private cache controls and avoid recording tokens in access logs.

## Input and audio

On desktop, keyboard and standard Gamepad API controllers feed RetroPad, with a stick dead zone and a D-pad fallback. Escape or the on-screen control pauses emulation and opens the session menu. Clear pressed input on blur, pause and controller disconnect. Reset the frame clock on resume.

On TV, a D-pad and Select can navigate the library and pause menu, and can handle simple single-button games if held and simultaneous input is exposed. A Siri Remote primarily provides navigation gestures and button presses. Multi-button action games and analog N64 games should require a gamepad. Preserve a working remote Back/Menu path out of gameplay on both TV platforms.

Use a short buffered audio queue from the core's reported sample rate into the host output rate. Start audio on an explicit Play gesture, and discard queued audio on pause, backgrounding and quit. Start with 40–60 ms of audio buffering and tune against underruns. Keep test and screenshot sessions digitally muted. Measure audio latency separately from frame throughput.

| System | Target | Initial performance budget |
| --- | --- | --- |
| NES | Native NTSC approximately 60 Hz, PAL approximately 50 Hz | p95 core step and upload under 6 ms |
| SNES | Native NTSC approximately 60 Hz, PAL approximately 50 Hz | p95 under 12 ms, including special-chip titles in qualification |
| N64 | Native video interrupt rate with title-dependent rendered frame rate | p95 under 12 ms at 320×240, measure unique rendered frames and audio underruns separately |

Report core steps and video submissions separately. A 60 Hz N64 VI rate does not establish a 60 fps game.

## Saves

Battery RAM uses `RETRO_MEMORY_SAVE_RAM`. Load before the first step. Periodically flush changed bytes, and flush again on pause/quit. Save against the viewer and immutable ROM digest, with a revision precondition so a second client cannot silently overwrite progress. A stale writer receives a conflict and can reload the newer revision or keep a separately named copy in a future UI. The spike keeps mock saves in process memory across plays and page reloads.

Save states need a separate explicit slot API keyed by ROM digest, core ID, build/version and slot. Enforce byte and slot quotas, use exact revision matching, and offer explicit restore. State portability across core versions is a per-core migration problem. Normal battery RAM should stay independent of core builds when their save representation is compatible. For production, persist saves atomically on disk and include them in viewer backup and deletion policy.

## Platforms and distribution

The app shares capability selection, controller actions and save synchronization in
`packages/core`. Each runtime declares one platform capability profile and supplies
a port for opening and stepping the core, submitting video and audio, applying input
and reading or restoring save bytes. ROM grants and save endpoints are identical
across platforms. Native receives a verified ROM file or bytes from trusted client
code and owns timing, input sampling and audio callbacks without a per-frame JS bridge.

| Client | Core, video and audio | Input |
| --- | --- | --- |
| Web | Bundled FCEUmm and bsnes, single-thread WASM, Canvas and Web Audio. Qualify N64 separately with a WebGL-capable host. | Browser keyboard and Gamepad API |
| tvOS and iOS | Static libretro archives behind a small Obj-C++/C++ host in `modules/vela-player`. tvOS has no WKWebView. Upload 2D frames into Metal textures and present them on a display-linked surface. For N64, qualify a Metal renderer or GLES through ANGLE. Feed AudioUnit or AVAudioEngine through a native ring buffer and handle audio interruptions. | GameController.framework for MFi, Xbox and PlayStation controllers. The Siri Remote's micro gamepad is suitable only for simple NES controls. |
| Android and Android TV | Package allowlisted native cores with the NDK. Host them through JNI, use GLES on a Surface and Oboe/AAudio for output. Evaluate GPL-3.0 [LibretroDroid](https://github.com/Swordfish90/LibretroDroid) as the host and audit its transitive dependencies and selected cores. | KeyEvents and MotionEvents, translated from Android's controller axes and buttons. Handle TV D-pad focus outside gameplay. |
| Desktop | Reuse the web runtime first. Existing native desktop hosts can adopt the libretro port if latency or compatibility warrants it. | Keyboard and Gamepad API, or host-native HID behind the same mapping |

Use separate, prefixed libretro entry points in static Apple archives to avoid
symbol collisions. Pin the upstream revisions and toolchains, build by OS and
architecture including simulator slices, and package only the selected device
slices. Ship matching source, integration patches, build recipes and notices
alongside binaries. Audit linked components and verify GPL distribution terms
for TestFlight and the App Store before distributing an Apple build. Measure
the stripped archive, compressed download and installed app deltas by ABI.
Initial planning allowance is 1–3 MiB for NES plus SNES and another 3–8 MiB for
N64 per device ABI, pending builds. Ship the native graphics backend only when
its size and performance are known.

iOS and tvOS builds must work without JIT. Use a cached interpreter for N64
where supported by the pinned core and compare it to the pure interpreter.
The tvOS simulator can prove integration, but measuring Apple TV 4K third
generation performance requires an authorized test device, a redistribution-cleared
3D ROM and a release build. Record VI rate, unique frames, p95 frame time, audio
underruns and thermal throttling from a sustained run before advertising N64.

Apple's [App Review Guidelines 4.7](https://developer.apple.com/app-store/review/guidelines/#third-party-software)
allow retro console and PC emulators to offer game downloads. The app remains
responsible for the offered software and applicable laws. Review 4.7.1–4.7.5
with TestFlight release owners, including privacy and per-software consent,
content controls, the universal-link index and metadata, age-based access,
and limits on native API exposure. Bundle the emulator code and treat ROM
bytes as guest data.

### Delivery order

1. Web mock with FCEUmm and bsnes, then desktop reuse. Establish shared contracts,
   frame pacing, input and battery RAM sync.
2. tvOS simulator proof with one NES fixture, muted. Extend the native host to
   SNES and iOS, then qualify gamepad lifecycle, focus and audio on approved devices.
3. Android and Android TV JNI proof with the same fixtures and wire contract.
4. Qualify N64 per runtime. Advertise it only on profiles that meet the budget.

## Ether handoff

- Scan only configured owner folders, map formats and regions, and validate header/size before issuing a grant. Use a safe extracted immutable file for supported archives. Inventory security and catalogue visibility stay with Ether.
- Hash normalized ROM content for No-Intro matching where the DAT requires header normalization. Keep the original-byte SHA-256 as a separate file and save identity. Support unmatched homebrew and owner metadata overrides. Decide how to handle patches, translations and revision changes.
- Resolve metadata and licensed box art, report provenance and cache artwork through normal signed references. Decide which provider the plugin can use and how to handle missing matches.
- Define grant expiry, byte limits and feature negotiation before the wire freezes. Agree on save CAS semantics, offline copy recovery, shared controller ports, save quotas and format compatibility per core.
