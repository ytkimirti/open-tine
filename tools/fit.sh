#!/bin/sh
# Levels the keys, renders test notes and compares them with the reference recordings.
set -e; cd "$(dirname "$0")/.."; bun tools/voice.ts; bun tools/notes.ts out/notes
cd "$HOME/tmp/rh-ref" && nice venv/bin/python -I cmp.py "$OLDPWD/out/notes/*.wav"
