#!/usr/bin/env bash
# Einmalig: Testsignale für den simulierten Raum entpacken. Braucht ffmpeg.
set -e
cd "$(dirname "$0")"; mkdir -p build/raw
for p in 20-aac 51-dolby 71-flac; do ffmpeg -y -loglevel error -i ../media/test-$p.mp4 -f f32le build/raw/${p%%-*}.f32; done
echo "Bereit."
