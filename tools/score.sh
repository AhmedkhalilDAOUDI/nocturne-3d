#!/bin/bash
# macOS with Command Line Tools and FFmpeg (libmp3lame).
set -euo pipefail
cd "$(dirname "$0")/.."
build=$(mktemp -d)
trap 'rm -rf "$build"' EXIT
mkdir -p audio
clang++ -std=c++17 -O3 -Wall -Wextra -framework AudioToolbox tools/score.cpp -o "$build/score"
if [ "$#" -eq 0 ]; then set -- velvet blue last june; fi
for song in "$@"; do
  "$build/score" "$song" | ffmpeg -v error -f f32le -ar 44100 -ac 2 -i - \
    -metadata album=Nocturne -metadata title="$song" -c:a libmp3lame -b:a 160k -y "$build/$song.mp3"
  mv "$build/$song.mp3" audio/
done
