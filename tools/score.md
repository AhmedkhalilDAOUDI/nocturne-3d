# Nocturne score

Four original 32-bar jazz miniatures, composed for this penthouse. The melody, voicings, bass lines and drum patterns are in [score.cpp](score.cpp).

| File | Key | Pulse | Loop duration |
| --- | --- | --- | --- |
| velvet.mp3 | B-flat minor | 68 BPM, 4/4 | 112.941 s |
| blue.mp3 | E-flat major | 60 BPM, 3/4 | 96 s |
| last.mp3 | F major | 84 BPM, 4/4 | 91.429 s |
| june.mp3 | D minor | 76 BPM, 4/4 | 101.053 s |

The second ending opens with May playing the five notes the player learned. The saxophone answers her in the next four bars.

The trio uses the built-in macOS DLS Music Device piano, tenor sax and acoustic bass. Brushes are synthesized from filtered noise. Pitch bends, breath pressure, swing, timing offsets and the stereo room are rendered in the score. The game ships the performances as 44.1 kHz stereo MP3s. No instrument banks or recordings from the reference materials are bundled.

To regenerate on macOS with Command Line Tools and FFmpeg including libmp3lame, run `./tools/score.sh` from the Nocturne directory. The script replaces the four files in `audio/`. Each loop is exactly 32 bars after gapless MP3 decoding. Rendering includes the preceding six seconds to carry the ends of notes into the first beat.
