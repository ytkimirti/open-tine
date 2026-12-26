#!/usr/bin/env bash
# Everything for one piece, in the work folder: solve.sh <take, or piece.piano> [string|tine|reed] [workers]
set -euo pipefail; n=$1; here=$(cd "$(dirname "$0")" && pwd); export KB=${2:-${n##*.}} PYTHONPATH=$here; score=$here/../../static/takes/$n.json; [[ -f $score ]] || score=out/$n.score.json
python "$here/prior.py" "$n"; bun "$here/fingers-cli.ts" "$score" "out/$n.fing.json" weights.json "out/$n.prior.json"; python "$here/whole.py" "$n" "${3:-12}"
