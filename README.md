# spacejam

Drop in a song and it turns into a track in space. You fly it.

![Launching from the menu into a song](docs/launch.gif)

## Play it
Press **Code → Download ZIP** and unzip. On Windows, double-click `Play spacejam.bat`: it opens in its own window and asks
for the faster graphics card. Anywhere else, open `index.html` in Chrome, Edge or Brave. No internet needed.

Three original songs are built in. To fly your own, drag a sound file onto the menu or press **Add your own song**.
Your songs stay on your computer.

## How to fly
| | Mouse | Keyboard | Gamepad |
|---|---|---|---|
| Steer | move | arrows or WASD | left stick |
| Dash | click | Space | A |
| Pause / start over | | Esc / R | Start |

- **Bubbles** sit on the notes. Go through the middle for a perfect.
- **Ribbons** are long notes. Stay on them.
- **Glass** lands on the biggest beats. Dash when the ring closes, or you hit it.
- **Black and red licorice** hurts.
- Misses drain your shield, streaks fill it back up. On **Chill** you can't lose.

If things pop before you hear them, move **Sound delay** to the right in Settings. Bluetooth headphones usually need it.

![Smashing through glass on the drop](docs/glass.jpg)

## How a song becomes a track
1. **Listen.** The song is cut into about 86 slices a second. Sudden jumps in loudness are the notes, and the spacing
   that lines up best with itself is the beat. Big changes in energy split it into calm parts, build-ups and drops.
2. **Bend the road.** Calm parts drift, build-ups climb, drops fall off a cliff. Loud parts get loops and corkscrews.
3. **Place things.** The strongest notes become bubbles, higher notes further right, like a piano. Nothing is placed
   further away than the ship can reach in time.

The same song always gives the same track.

![A loop coming up](docs/loop.jpg)

## How it fits together
| File | Job |
|---|---|
| `src/analyze.js` | finds the beat, notes, sections, drops and key |
| `src/path.js`, `src/map.js` | the road, and what goes on it |
| `src/flight.js`, `src/game.js` | how the ship moves, scoring, camera, menu to flight with no cuts |
| `src/surface.js`, `src/ship.js`, `src/letters.js` | puffy shapes, the ship, the title |
| `src/look.js`, `src/sky.js`, `src/track.js`, `src/stage.js`, `src/post.js` | materials, space, the mirror road, everything on it, glow |
| `src/audio.js` | playback and sound effects |
| `music/` | a small synthesizer in Python, and the three songs written as code |

The reflections are a simple trick: everything near the road is drawn a second time upside-down, and the road shows that
picture with ripples in it.

## Build and test
```
python tools/setup.py          # once: gets three.js and esbuild
python tools/build.py          # makes index.html
python music/songs.py          # renders the songs again (needs numpy, scipy, ffmpeg)
```
Tests need `pip install playwright` and Chrome:
- `python tools/js.py tools/check_ear.js`: is the beat right? Checked against songs whose true notes are known
- `python tools/js.py tools/check_map.js`: a test pilot flies every song on every level, and must be able to get everything
- `python tools/test_game.py`: uses the game like a person: menus, mouse, keys, adding songs, frame rate and sync

## Credits
[three.js](https://threejs.org) and the [Unbounded](https://fonts.google.com/specimen/Unbounded) font. Not connected to the film.
