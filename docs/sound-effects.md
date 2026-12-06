# Fab audio

The game uses 29 ElevenLabs Sound Effects v3 one-shots, a looping fab ambience bed, and two instrumental Eleven Music tracks. Audio starts after a browser interaction. Press **M** to mute or unmute music, ambience, and effects. To replace a clip, keep its filename so the existing event can play it.

## Original five one-shots

Generate one mono shot per effect. Keep the tail short enough for repeated play and leave voices, music, and ambient beds out of each clip.

| Clip | Target | Prompt |
| --- | --- | --- |
| `order-handoff.mp3` | 0.85 s | One stiff shipment form handed across a steel counter, recorded close up. A crisp paper flick, brief dry flutter, then one soft, flat tap. Keep the paper prominent and the steel tap quiet. |
| `etcher-ready.mp3` | 0.75 s | Semiconductor wafer etcher completing a cycle. Start with one sharp solenoid release, follow it immediately with a short pneumatic puff, and end on a quiet, high confirmation pip. Dry and close-miked. |
| `assembly-lock.mp3` | 0.60 s | A small GPU component seats in an electronics jig. One precise hard plastic snap with a tiny metallic spring tick underneath. Keep the transient sharp and the tail very short. No beeps. |
| `fire-alert.mp3` | 0.85 s | A compact industrial machine’s overheat warning. Two sharp descending piezo pulses close together, cutting off cleanly. Urgent but controlled. No long siren or explosion. |
| `shipment-scan.mp3` | 0.80 s | A boxed graphics card passes a dispatch scanner. One tight optical barcode chirp followed by a short rising pair of approval tones. Bright, warm, and dry, with a clean cutoff. |

## Additional one-shots

| Clip | Target | Prompt |
| --- | --- | --- |
| `menu-click.mp3` | 0.50 s | A tiny tactile arcade menu selection: one close mechanical key switch click with a soft digital tick tucked directly underneath, over in 80 milliseconds, dry and confident. |
| `shift-ready.mp3` | 0.90 s | A short ready signal from a fab control console: two muted ascending electronic pips and a compact warm final confirmation tone. Optimistic, precisely separated, clean cutoff, no sustained alarm. |
| `shift-end.mp3` | 1.25 s | Compact end-of-shift arcade stinger from an industrial terminal. A firm low relay clunk, then three warm plucked synth notes that resolve and end cleanly. Satisfying without fanfare. |
| `footstep.mp3` | 0.50 s | One light rubber-soled safety boot step onto smooth sealed fab concrete. Heel and toe in one close dry muted tap, small scuff, no other steps or heavy impact. |
| `dash.mp3` | 0.50 s | A fast short movement accent, sneaker friction against smooth factory tile with one soft airy swish. Starts sharply and stops immediately, light and agile. |
| `part-pickup.mp3` | 0.50 s | A circuit board being lifted from a plastic antistatic tray. One brief plastic scrape and an airy light fingertip click; dry, quiet, small object. |
| `part-place.mp3` | 0.50 s | A small bare green PCB is set onto a rubberized electronics workbench. Single low dry tap with a tiny light metal tick, very short decay. |
| `part-throw.mp3` | 0.50 s | One quick air whoosh as a palm-sized plastic electronics part is tossed across a bench. Very short front-loaded sweep, ends before any landing. |
| `conveyor-transfer.mp3` | 0.50 s | A small component crosses a join in a short roller conveyor. A dry double mechanical tick with a hint of bearing rattle, no continuous belt sound. |
| `belt-reverse.mp3` | 0.75 s | One industrial conveyor reversal: fast relay clack, a short descending motor whirr that catches and turns back up, then silence. No warning tones. |
| `etcher-start.mp3` | 0.65 s | One wafer etcher chamber closes: a crisp mechanical latch followed by a short tight vacuum chuck hiss. Precision machine, close mic, abrupt cutoff. |
| `etcher-hot.mp3` | 0.50 s | One brief dry high electronic overtemperature pip from a wafer etcher. Thin, readable above workshop ambience, with a quick decay and a tiny relay tick. |
| `solder-joint.mp3` | 0.55 s | Solder flux touches one tiny heated PCB pad: a quick bright sizzle with two microscopic dry pops, abruptly stopping as the iron lifts. Delicate and close, no large fire or welding. |
| `solder-rework.mp3` | 0.50 s | A very short electronic reject chirp with a tiny dry electrical spit at the start. Two low slightly descending chirps, clear but gentle, no loud alarm. |
| `chip-burn.mp3` | 0.65 s | A tiny electronic chip overheats on a wafer plate. One brief dry electrical crack, followed by a short fizz and cutoff, no big explosion or loud siren. |
| `fan-mount.mp3` | 0.60 s | One GPU cooling fan clicks into its retention clip: a dry firm plastic lock, followed by a tiny blade flick and immediate stop, close mic. |
| `pack-seal.mp3` | 0.65 s | One electronics shipping carton is sealed. A short pull of clear packing tape with its characteristic crisp rip and a soft cardboard palm tap. No repeated tape pulls. |
| `trash-drop.mp3` | 0.55 s | One tiny scrap PCB drops into a lined metal electronics recycling bin. A single contained clatter, slightly hollow, with a quick lid tick and no long ring. |
| `extinguisher-burst.mp3` | 0.85 s | Close short burst of a portable fire extinguisher. Trigger clicks, then a broad dry pressurized hiss lasting half a second and cuts off cleanly. No flames or voices. |
| `fire-out.mp3` | 0.65 s | A very short hiss of steam dissipating from an extinguished electronics workbench. Starts with a compact soft crackle and settles quickly to silence. |
| `review-open.mp3` | 0.55 s | One short slide of a small shipment folder across a dry counter, finished with a tiny crisp paper slap. Tight close mic, quieter than an alarm. |
| `review-approve.mp3` | 0.55 s | One rubber approval stamp on a paper order form over a sturdy desk. Crisp wood-backed small thock with brief paper texture and a tiny positive electronic pip. |
| `review-deny.mp3` | 0.55 s | One dry rubber stamp lands on a paper order form. Short firm thud followed by a single muted downward electronic pip. Clear reject cue without a loud buzzer. |
| `buyer-walkout.mp3` | 0.55 s | One brief descending two-note arcade cue, muted rounded synth plucks, a small loss or missed-sale notification, short and dry. |

## Beds

The menu and shift themes use a short crossfade at the loop seam. The ambience bed stays under the opening handoff and during gameplay.

| Clip | Target | Prompt |
| --- | --- | --- |
| `fab-room.mp3` | 9 s | Seamless unobtrusive room tone inside a semiconductor manufacturing fab. Low steady filtered-air HVAC and ventilation, smooth distant enclosed electric motor hum, faint soft air handling texture. No rhythmic pulse, recognizable pitch melody, transients, beeps, alarms, footsteps, human speech or music. Stable level and texture throughout; continuous through the loop seam. |
| `menu-theme.mp3` | 21 s | Instrumental title-menu loop for a stylish local co-op GPU factory arcade game. 92 BPM, four square musical phrases. Warm analog synth bass, dusty snappy drums, soft clean chords and sparse playful little arpeggiated highlights. Punchy but easygoing. Immediate groove on beat one, consistent energy, no long intro, no sharp cymbal crashes, no vocals, no spoken words, no fade-out, no final cadence. Final bar should transition naturally back to the first. |
| `shift-theme.mp3` | 30 s | Instrumental gameplay loop for an energetic local co-op electronics assembly game. 112 BPM, bouncy syncopated low synth bass, tight kick, dry rim clicks, quiet closed hats, soft clipped electric-piano stabs, occasional warm modular-synth accents. Playful and focused, slightly industrial without harshness. Restrained melodic movement, leave plenty of room for machine sounds and alarms. Groove begins immediately, steady mix, no build-up, breakdown, vocals, spoken words or hard ending. End at a bar boundary that naturally cycles to the beginning. |

## Day result voice clips

User-supplied Downloads clips `lovelyterrificwork.mp3` and `checkmorecarefully.mp3` are shipped as `voice/day-good.mp3` and `voice/day-bad.mp3`. Play the matching clip once at shift end through the shared audio mute control. Stop playback on returning to the menu or starting the next day.

## Ambient menu score

`music/menu-ambient.mp3` is an original, locally synthesized 32-second stereo loop. Four overlapping minor/ninth pads and sparse bell notes sit above the quiet fab room tone. No drums or vocals. Oscillators complete whole cycles across the loop boundary. Menu audio unlocks on a click or key press; the explicit Enable ambient music button also clears a saved mute. M toggles all audio.

Menu and gameplay background beds use dedicated looping HTML audio elements, independent of Web Audio sound effects. They preload on startup and retry playback on player input. Sound stays enabled. There is no mute button or M shortcut. Saved mute preferences are cleared. Browser autoplay restrictions are handled by retrying on the first click or key press.

The title screen now uses `music/menu-theme.mp3`: a relaxed 92 BPM synth groove with drums, bass, chords, and melodic arpeggios. It replaces the ambient pad score in the menu playback rotation.

## GNN cutscene sound effects

Generated with ElevenLabs SFX v3, one take per cue, prompt influence 0.55, no loops. Eight short reusable clips; response headers reported 65 credits total. Each cue is normalized for consistent playback, plays once on scene entry, and stops when the scene changes or the broadcast is skipped. Spoken dialogue remains on its own audio player.

| File | Duration | Prompt |
| --- | --- | --- |
| `news-sting.mp3` | 1.3s | A premium television breaking-news ident in miniature. A quick low cinematic thump, a bright ascending glassy three-note brass-and-synth signature, and a precise tight final hit. Energetic satirical newsroom, polished broadcast production. Entire logo resolves within 1.3 seconds. No speech, singing, crowd, music bed or long reverb. |
| `news-wipe.mp3` | 0.5s | A single sleek television lower-third graphic sliding on screen. A very short stereo left-to-right airy swish resolving into one tiny rounded digital tick. Sophisticated and quiet enough under news narration. Dry cutoff, no voice, music or ambient bed. |
| `cargo-evidence.mp3` | 0.75s | A close small steel shipping-container evidence latch is snapped open, one compact metallic clack followed by a brief clean handheld barcode scanner chirp. Tight forensic cargo inspection Foley, not a large door slam. One shot, no voices, music, room sound or long metallic ringing. |
| `feed-switch.mp3` | 0.5s | One short broadcast satellite feed handoff. A precise dry relay tick, a tiny crisp filtered static flutter, and a brief soft tuning pip. Clean modern live television transition, no radio voices, music, sustained static or ringing. |
| `press-shutter.mp3` | 0.5s | One close professional DSLR press camera shutter fires once. Fast double mechanical clack with a tiny sharp electronic flash recharge tick. Restrained White House press-room Foley, isolated dry one shot, no crowd, voices, applause or music. |
| `patience-drop.mp3` | 0.8s | A compact satirical strategy-game penalty cue for a political patience meter falling. Three rounded descending muted electronic notes followed by a soft low terminal thud. Readable, a little dryly comic, never alarming or harsh. No voice, music bed or long tail. |
| `policy-stamp.mp3` | 0.65s | One official executive-order document receives a heavy rubber stamp on a wooden desk. Short papery shuffle, one satisfying authoritative close thock, and a tiny precise latch tick. Clean one-shot Foley, no speech, music, office ambience or repeated stamps. |
| `audit-result.mp3` | 0.85s | A short clean corporate audit-complete sound. Two precise rounded electronic verification pips rising into one warm restrained resolved bell, with a tiny physical terminal relay click at the start. Polished game results cue, no applause, voices, music bed or long ringing tail. |


## Customer arrival voiceovers

All 12 authored campaign arrival lines are prerendered in `assets/audio/customers/` with ElevenLabs Flash v2.5 and Yu — Natural & Energetic Asian Female (`49GHemjSs7Dp4fi77m6O`), an adult female library voice with natural Hong Kong English. `manifest.js` records the exact text, voice, model and duration. Regenerate missing takes with `python tools/audio/generate_customer_voices.py`; the tool reads `ELEVENLABS_API_KEY` or a hidden prompt and reuses existing files. No key or runtime API call is included in the game.

First customers speak during the opening handoff; later customers speak once they reach their booth. Lines queue rather than overlap, background music ducks during speech, and new shifts/broadcasts stop any remaining customer audio. A handoff line can finish over gameplay after the opening camera pulls back.

Background music and fab ambience stay looped through menus, play and results, quieter under customer voices and broadcasts. Playback is attempted immediately and retried on the earliest click, keypress or touch, and when the page regains focus. Browser autoplay restrictions can still require that first interaction; a webpage cannot override the browser policy.
