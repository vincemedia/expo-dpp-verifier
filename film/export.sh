#!/bin/sh
# The master remains in the render folder. Commit the smaller 720p encode.
set -eu
dest=../docs/media
ffmpeg -v error -y -i "$1/passcheck.mp4" -map 0:v -map 0:a -map 0:s \
  -vf 'scale=720:1280:flags=lanczos' -c:v libx264 -preset medium -threads 6 -crf 20 \
  -c:a copy -c:s copy -movflags +faststart "$dest/passcheck.mp4"
ffmpeg -v error -y -i "$dest/passcheck.mp4" -filter_complex \
  "[0:v]select='between(t,3.8,6.6)+between(t,7.1,10.45)+between(t,24.6,27.7)+between(t,30.85,33.75)',setpts=N/30/TB,fps=10,scale=324:576:flags=lanczos,split[a][b];[a]palettegen=max_colors=160[p];[b][p]paletteuse=dither=bayer:bayer_scale=4" \
  -loop 0 "$dest/passcheck.gif"
