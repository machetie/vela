#!/usr/bin/env bash
set -euo pipefail
# Activate Emscripten 4.0.23 first. Pass a disposable build/source directory.
root="$(cd "$(dirname "$0")/../../.." && pwd)"
src="$root/modules/vela-player/retro"
out="$root/apps/vela/public/retro"
work="$(cd "${1:?pass a scratch directory}" && pwd)"

checkout() {
  local core="$1" url="$2" revision="$3"
  if [[ ! -d "$work/$core/.git" ]]; then
    git init "$work/$core"
    git -C "$work/$core" fetch --depth 1 "$url" "$revision"
    git -C "$work/$core" checkout --detach FETCH_HEAD
  fi
  [[ "$(git -C "$work/$core" rev-parse HEAD)" == "$revision" ]]
}

checkout fceumm https://github.com/libretro/libretro-fceumm.git fb919fb6fa881aaa6279b765d480220579e5c606
checkout bsnes https://github.com/libretro/bsnes.git 63ee22f7af8f5d1ada295c2c98fd7bf261fa62a7
make -C "$work/fceumm" -f Makefile.libretro -j "${JOBS:-3}" platform=emscripten CC=emcc AR=emar TARGET=core.a
# Replace the platform-selected libco implementation in the disposable checkout.
cp "$src/fiber.c" "$work/bsnes/libco/libco.c"
make -C "$work/bsnes" -j "${JOBS:-3}" platform=unix STATIC_LINKING=1 FRONTEND_SUPPORTS_RGB565=0 CORE_DEFINE="-DAPI_POSIX -Wno-invalid-specialization" CC=emcc CXX=em++ AR=emar TARGET=core.a

link() {
  local core="$1" headers="$2"
  shift 2
  emcc -O3 -I"$work/$core/$headers" -c "$src/host.c" -o "$work/$core/host.o"
  em++ -O3 "$work/$core/host.o" "$work/$core/core.a" --no-entry \
    -sMODULARIZE -sEXPORT_ES6 -sENVIRONMENT=web -sALLOW_MEMORY_GROWTH \
    -sSTACK_SIZE=1048576 -sEXPORTED_FUNCTIONS=_malloc,_free \
    -sEXPORTED_RUNTIME_METHODS=HEAPU8,HEAPU16,HEAPU32,HEAP16 \
    -o "$out/$core.mjs" "$@"
}
mkdir -p "$out"
link fceumm src/drivers/libretro/libretro-common/include
link bsnes bsnes/target-libretro -sASYNCIFY
