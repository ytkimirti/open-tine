#!/bin/bash
# setup.sh : everything correct.py needs, inside this folder. Needs uv and ffmpeg
set -e; cd "$(dirname "$0")"
uv venv -q --clear -p 3.12 env; uv pip install -q -p env/bin/python --torch-backend cpu -r requirements.txt
uv venv -q --clear -p 3.11 env-bp; uv pip install -q -p env-bp/bin/python --overrides <(echo 'tensorflow; sys_platform == "none"') 'basic-pitch[onnx]==0.4.0' 'setuptools<81' # for electric pianos; its packages clash with the others. ONNX runs it, TensorFlow is left out
# Transkun V2 Aug, the second checkpoint, from the links in https://github.com/Yujia-Yan/Transkun
[ -s lab/aug/checkpoint.pt ] || { mkdir -p lab/aug; t=$(mktemp -d); uvx -q gdown -q 1Hg5ua8vYdtg1Y-MnXD0mLyhRK9Srd7hm -O "$t/aug"; python3 -c 'import shutil,sys; shutil.unpack_archive(sys.argv[1],sys.argv[2],"zip")' "$t/aug" "$t/x" 2>/dev/null || tar xf "$t/aug" -C "$t"; cp "$(find "$t" -name checkpoint.pt | head -1)" "$(find "$t" -name model.conf | head -1)" lab/aug/; rm -r "$t"; }
echo ready
