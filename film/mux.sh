#!/bin/sh
# Combine the new picture with a final mix or the audio from a previous export.
set -eu
dest=../docs/media
ffmpeg -v error -y -i "$1/picture.mp4" -i "$2" -i "$dest/passcheck.vtt" \
  -map 0:v:0 -map 1:a:0 -map 2:s:0 -c:v copy -c:a aac -b:a 192k -c:s mov_text \
  -metadata:s:s:0 language=eng -metadata:s:a:0 language=eng -disposition:s:0 0 \
  -metadata title="Passcheck | The story behind a battery" -movflags +faststart -t 64 "$1/passcheck.mp4"
