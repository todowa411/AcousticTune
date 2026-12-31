#!/usr/bin/env bash
# Virtuelle Tonschleife für die Browsertests (Linux, PulseAudio). room = Stereo als Mikrofon, s8 = 7.1-Ausgang
export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/tmp/xdg}"; mkdir -p "$XDG_RUNTIME_DIR" "$(dirname "$0")/build"
pactl info >/dev/null 2>&1 || { pulseaudio --exit-idle-time=-1 -n --load=module-native-protocol-unix --daemonize=yes; sleep 1; }
pactl list short sinks | grep -q '\broom\b' || { pactl load-module module-null-sink sink_name=room rate=48000 channels=2; pactl load-module module-remap-source master=room.monitor source_name=mic; } >/dev/null
pactl list short sinks | grep -q '\bs8\b' || pactl load-module module-null-sink sink_name=s8 rate=48000 channels=8 channel_map=front-left,front-right,front-center,lfe,rear-left,rear-right,side-left,side-right >/dev/null
pactl set-default-sink "${1:-room}"; pactl set-default-source mic
