// SPDX-License-Identifier: ISC
// Emscripten implementation of bsnes's libco interface.
#include "libco.h"
#include <emscripten/fiber.h>
#include <stdlib.h>
#include <stdint.h>

typedef struct {
  emscripten_fiber_t fiber;
  void (*entry)(void);
  unsigned char stacks[];
} Thread;

static emscripten_fiber_t main_fiber;
static unsigned char main_async_stack[64 * 1024] __attribute__((aligned(16)));
static emscripten_fiber_t *active;

cothread_t co_active(void) {
  if (!active) {
    emscripten_fiber_init_from_current_context(&main_fiber, main_async_stack, sizeof main_async_stack);
    active = &main_fiber;
  }
  return active;
}

static void run(void *arg) {
  ((Thread *)arg)->entry();
  abort();
}

cothread_t co_create(unsigned int size, void (*entry)(void)) {
  const unsigned int async_size = 64 * 1024;
  size = (size + 15) & ~15;
  Thread *thread = malloc(sizeof *thread + size + async_size + 15);
  if (!thread) return NULL;
  unsigned char *stack = (void *)(((uintptr_t)thread->stacks + 15) & ~(uintptr_t)15);
  thread->entry = entry;
  emscripten_fiber_init(&thread->fiber, run, thread, stack, size, stack + size, async_size);
  return &thread->fiber;
}

void co_delete(cothread_t thread) { free(thread); }
void co_switch(cothread_t thread) {
  emscripten_fiber_t *previous = co_active();
  active = thread;
  emscripten_fiber_swap(previous, active);
}
