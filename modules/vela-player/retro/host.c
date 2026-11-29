// SPDX-License-Identifier: GPL-3.0-only
#include "libretro.h"
#include <emscripten.h>
#include <stdlib.h>
#include <string.h>

static enum retro_pixel_format format = RETRO_PIXEL_FORMAT_0RGB1555;
static uint16_t buttons;
static struct retro_system_av_info av;
static void *rom;

EM_JS(void, video_frame, (const void *data, unsigned width, unsigned height, size_t pitch, int pixel_format), {
  Module.onVideo(data, width, height, pitch, pixel_format);
});
EM_JS(void, audio_batch, (const int16_t *data, size_t frames), {
  Module.onAudio(data, frames);
});

static bool environment(unsigned cmd, void *data) {
  switch (cmd) {
    case RETRO_ENVIRONMENT_SET_PIXEL_FORMAT:
      format = *(enum retro_pixel_format *)data;
      return format <= RETRO_PIXEL_FORMAT_RGB565;
    case RETRO_ENVIRONMENT_GET_VARIABLE:
      ((struct retro_variable *)data)->value = NULL;
      return false;
    case RETRO_ENVIRONMENT_GET_VARIABLE_UPDATE:
      *(bool *)data = false;
      return true;
    case RETRO_ENVIRONMENT_GET_SYSTEM_DIRECTORY:
    case RETRO_ENVIRONMENT_GET_SAVE_DIRECTORY:
      *(const char **)data = "/";
      return true;
    case RETRO_ENVIRONMENT_GET_AUDIO_VIDEO_ENABLE:
      *(int *)data = 3;
      return true;
    case RETRO_ENVIRONMENT_GET_INPUT_BITMASKS:
      return true;
    default: return false;
  }
}

static void video(const void *data, unsigned width, unsigned height, size_t pitch) {
  if (data) video_frame(data, width, height, pitch, format);
}
static size_t audio(const int16_t *data, size_t frames) {
  audio_batch(data, frames);
  return frames;
}
static void sample(int16_t left, int16_t right) {
  const int16_t stereo[] = { left, right };
  audio(stereo, 1);
}
static void poll(void) {}
static int16_t input(unsigned port, unsigned device, unsigned index, unsigned id) {
  if (port || device != RETRO_DEVICE_JOYPAD || index) return 0;
  if (id == RETRO_DEVICE_ID_JOYPAD_MASK) return buttons;
  return id < 16 && (buttons & (1u << id)) != 0;
}

EMSCRIPTEN_KEEPALIVE int open_game(void *data, size_t size) {
  struct retro_game_info game = { .data = data, .size = size };
  retro_set_environment(environment);
  retro_set_video_refresh(video);
  retro_set_audio_sample(sample);
  retro_set_audio_sample_batch(audio);
  retro_set_input_poll(poll);
  retro_set_input_state(input);
  retro_init();
  if (!retro_load_game(&game)) { retro_deinit(); return 0; }
  rom = data;
  retro_set_controller_port_device(0, RETRO_DEVICE_JOYPAD);
  retro_get_system_av_info(&av);
  return 1;
}

EMSCRIPTEN_KEEPALIVE void step_game(unsigned mask) { buttons = mask; retro_run(); }
EMSCRIPTEN_KEEPALIVE double game_fps(void) { return av.timing.fps; }
EMSCRIPTEN_KEEPALIVE double sample_rate(void) { return av.timing.sample_rate; }
EMSCRIPTEN_KEEPALIVE void *save_data(void) { return retro_get_memory_data(RETRO_MEMORY_SAVE_RAM); }
EMSCRIPTEN_KEEPALIVE size_t save_size(void) { return retro_get_memory_size(RETRO_MEMORY_SAVE_RAM); }
EMSCRIPTEN_KEEPALIVE void close_game(void) { retro_unload_game(); retro_deinit(); free(rom); }
