# The story behind a battery

The [64-second film](../docs/media/passcheck.mp4) follows a fictional Hearth 10 battery from its label to a dated installation record. The screens show a successful sample check. Availability of public records can change. Matching records and a matching serial number cannot establish the authenticity of a physical battery.

## How the film was made

- The opening is a Blender model inspired by the sample battery. Its label and the end card both use the [sample QR](../docs/hearth-10.png).
- The moving phone frames use iPhone simulator captures from [shots](shots) and [the walkthrough](../docs/screenshots). The camera moves, highlights and tap indicators are animated for the film. The captures come from several checks. The edit compresses waiting time.
- The English narration and original instrumental score were generated with Sound, edited and mixed for this film. The [English captions](../docs/media/passcheck.vtt) double as a timed transcript.

## Render a new cut

Use Node 24, Blender 4.3, FFmpeg with libx264, and the Georgia italic font. The renderer uses the app’s Outfit and Geist Mono fonts. These steps start in the repository root and keep generated frames outside the mobile bundle.

```sh
npm ci
cd film
npm ci
out="$PWD/../build/film"
mkdir -p "$out/spin"
node label.mjs "$out/spin"
blender -b -t 7 --python-exit-code 1 --python battery.py -- "$out/spin"
node render.mjs "$out" 5.3 16 26 32 42 50 62
node render.mjs "$out"
sh mux.sh "$out" ../docs/media/passcheck.mp4
node captions.mjs "$out"
sh export.sh "$out"
```

On macOS, the Blender executable is usually `/Applications/Blender.app/Contents/MacOS/Blender`. The first render command writes stills at the specified seconds. The second renders the complete picture. Pass a new audio mix as the second argument to `mux.sh` to replace the existing soundtrack.

The output directory holds the 1080 × 1920 master with selectable subtitles and a second copy with captions drawn into the picture. The last command refreshes the 720 × 1280 copy and animated preview for the project README. Check both QR codes after encoding and review the captions against the final edit.
