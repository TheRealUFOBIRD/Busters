# BUSTERS — Blackwood Manor

A first-person co-op horror game that runs entirely in the browser. Up to **6 players** enter Blackwood Manor, a decaying 1890s Victorian house, to find the cursed relics and banish the ghost of Eleanor Blackwood.

**Play:** https://therealufobird.github.io/Busters/

## How to play
- **Enter Alone** for solo, or **Host Séance** and share the 5-letter code. Friends use **Join Séance**.
- Find all cursed relics (they glow faintly red), then go to the ritual circle in the cellar and **hold E** to banish her.
- She sleeps between hunts. When the lights die and the air turns cold, she is hunting: run, hide in wardrobes and closets, or hold your **focused beam** (right mouse) on her to drive her back.
- If she takes a teammate, you have 60 seconds to revive them at their body (hold E).

| Key | Action |
| --- | --- |
| W A S D | Move |
| Shift | Sprint (uses stamina) |
| Ctrl / C | Sneak (quieter, harder to see) |
| Space | Jump |
| E | Interact / hide / revive / ritual |
| F / Left mouse | Flashlight on/off |
| Right mouse | Focused beam (drains battery fast, stuns the ghost) |
| T | Chat (multiplayer) |
| Esc | Pause / settings |

## Tech
- [three.js](https://threejs.org) r170 via CDN import map — no build step.
- All textures (wallpaper, wood, brick, plaster…) are generated procedurally at load time with normal and roughness maps.
- All audio (ambience, footsteps, creaks, whispers, screams, heartbeat, menu music box) is synthesized live with WebAudio and positioned with HRTF.
- Multiplayer is peer-to-peer over WebRTC with [PeerJS](https://peerjs.com); the host runs the ghost AI. The public PeerJS broker is only used to connect players, so the game works from static GitHub Pages hosting.
- The ghost uses its bundled rig: the model's own Stalking/Chasing clips plus custom animations authored in code (`js/ghost.js`: Roam, Search, Hunt, Scream, Attack, Stunned, Idle) and a procedural head-tracking layer.
- The house is built from code in `js/map/` on top of a shared layout contract (`layout.js`) and builder API (`builder.js`); static geometry is merged per material at load.

## Run locally
```
node tools/serve.mjs 8080
```
Then open http://localhost:8080. (`npm i && node tools/smoke.mjs` runs a headless map sanity test.)

## Credits
Ghost model: "The Unvermeidlich Ghost – Darkness of Eclipse" (Sketchfab), supplied by the project owner.
