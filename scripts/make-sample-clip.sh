#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT_DIR="${1:-/tmp/tf-sample}"
FACE_VIDEO="${2:-/tmp/tf-sample/talking.mp4}"
mkdir -p "$OUT_DIR"

SSML="$OUT_DIR/script.ssml"
WAV="$OUT_DIR/voice.wav"
OUT="$OUT_DIR/trendflow-sample.mp4"

cat > "$SSML" <<'EOF'
<speak>
  Hey everyone, <break time="350ms"/> um, <break time="250ms"/> today I want to show you this product.
  <break time="1500ms"/>
  Uh, it is actually really good.
  <break time="900ms"/>
  The quality is amazing.
  <break time="800ms"/>
  Wait, let me start over.
  <break time="400ms"/>
  The quality is amazing and I use it every day.
  <break time="1300ms"/>
  So yeah, <break time="200ms"/> uh, <break time="200ms"/> check it out.
</speak>
EOF

espeak-ng -v en-us -s 142 -m -f "$SSML" -w "$WAV"
DURATION="$(ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "$WAV")"

ffmpeg -y -stream_loop -1 -i "$FACE_VIDEO" -i "$WAV" \
  -t "$DURATION" \
  -map 0:v:0 -map 1:a:0 \
  -c:v libx264 -preset veryfast -crf 20 -pix_fmt yuv420p \
  -c:a aac -b:a 160k -shortest \
  "$OUT"

ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "$OUT"
echo "$OUT"
