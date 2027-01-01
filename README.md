# Air Time

Open `index.html` through a web address (GitHub Pages works). Everything below has to be uploaded together.

- `index.html` – the page: menus, on-screen buttons, and the short loader that starts the game
- `css/`, `fonts/` – how it looks
- `js/` – the game itself, one file per part (see below)
- `songs/` – one MP3 per song, downloaded only when it is played
- `sounds/` – `effects.mp3`: engines, tyres and impacts. `hits.mp3`: kicks, falls and grunts. Voices by alex36917 and AderuMoro (freesound.org, CC BY 4.0, edited), Reitanna, Legnalegna55 and micahlg (CC0), via CC-Sounds

## Updating

After changing any file, raise `VERSION` in `index.html` (and the `?v=` number on the stylesheet line). That way everyone gets the new files together.

## Adding a song

1. Put the MP3 in `songs/`, for example `songs/new-song.mp3`.
2. Add a line to `TRACKS` in `js/music.js`, with `file: 'new-song'`. `loop` is the stretch that repeats, in seconds.

## Adding a cup or a track picture

Cups and tracks are listed in `CUPS` near the top of `js/front.js`. Put a picture in `img/` and give the track `pic: 'img/your-picture.jpg'`. A track without one shows the under construction card.

## What is where in js/

| File | What it holds |
| --- | --- |
| `core` | small helpers used everywhere |
| `tuning` | every handling number, vehicle settings, road surfaces, weather list |
| `track` | track shape, ramps, half pipes, the ground |
| `input` | controller, keyboard, touch |
| `physics` | driving, drifting, jumping, gliding, tricks |
| `stage` | the 3D scene, lights and shared helpers |
| `street-art`, `shapes` | graffiti painting and building blocks for models |
| `racers` | the computer drivers: who they are and how they think |
| `race` | free roam, races, laps, the finish recap, results and statistics |
| `host` | who is in charge of a room, the settings they share, and CPU riders in online races |
| `split` | split screen: extra players, their views, dials and menu |
| `map` | the map in the corner |
| `hud` | the painted clock, lap count and place |
| `trial` | time trials, ghosts and sharing them, the boards of best times and scores, session stats |
| `garage` | the garage behind the character select |
| `front` | title screen, main menu, cups, character select, event options |
| `menu` | moving round the menus with a controller |
| `kicks` | kicking a racer off, the fall, and getting back on |
| `acting` | waiting around, tempers, panics and D-pad taunts |
| `vehicles`, `rider`, `tricks`, `paraglider` | models, outfits and trick poses |
| `level`, `roads`, `hazards`, `sky`, `picture` | scenery, road surfaces, hazards, weather, screen effects |
| `sound`, `music` | effects and songs |
| `game`, `nitrous`, `draw` | laps, modes, camera, bottles, drawing each frame |
| `online` | rooms and other players |
| `relay` | the detour used when two networks refuse a direct connection |
| `interface`, `main` | menus, dial, and the loop that runs it all |

The files share one set of names and run in the order listed in `index.html`.
