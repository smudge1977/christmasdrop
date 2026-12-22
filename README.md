<img src="assets/icon.svg" width="64" height="64" alt="">

# ChristmasDrop

A festive, Space-Invaders-inspired arcade game where you pilot Santa's sleigh above scrolling snow-covered rooftops.

## Play

Open [`index.html`](index.html) in any modern browser — no build step or server required.

### Controls
- **Move**: `Arrow Keys` or `WASD` (or move/drag mouse/touch)
- **Drop Present**: `Space` / `Enter` / Click / Tap
- **Pause**: `P` or `Esc`
- **Mute SFX**: `M`

## Features
- **Chimney Delivery & Wind**: Drop presents down glowing cozy chimneys and golden wreath priority chimneys while adjusting for shifting winter gusts. Avoid roaring fire chimneys or your presents get scorched!
- **Space Invaders Reindeer Chaos**:
  - Sweeping **off-duty reindeer formation** that bounces falling presents sideways (`BONK!`) — pull off **Antler Bank Shots** into chimneys for triple points!
  - Formation reindeer lob upward **snowballs & runaway carrots**.
  - **Carrot-Crazed Dasher** edge-telegraphed sprints across Santa's lane.
  - **Sleepy Reindeer** drifting with `Zzz` bubbles.
  - **Tangled Fairy-Light Duos** spinning through the sky.
  - **Rudolph Glare** red-nose flash dazzle from Wave 2 onward.
- **Mid-Flight Restocking**: Your sack holds 12 presents. Catch **Elf Parachute Sacks** (`+6`) and rare **Golden Sacks** (temporary bottomless turbo sack), or hit a 5-delivery streak for a **Good List +2** bonus.
- **Chimney Treats**:
  - **Sherry**: +120 pts and `2×` score bonus when bold — drink too much and your steering gets tipsy, hiccupy, and briefly inverted when *blotto*!
  - **Mince Pies**: +100 pts and heavier, faster drops (less wind drift) — eat too many and Santa's sleigh sags lower toward the reindeer until a hilarious **BURRRP** blast clears nearby hazards!
  - **Hot Tea / Milk**: Sobers you up and lightens the sleigh.
- **Procedural Web Audio SFX**: Zero external sound files needed, with a mute toggle.
- **High Score Persistence**: Saved locally in `localStorage`.

## Deployment (GitHub Pages)

GitHub Pages serves from the **`gh-pages`** branch (`/`) so the latest `main` build stays at the root while tags, branches, and PR previews remain available at permanent subpaths:

| Source | Path | URL | Workflow |
| --- | --- | --- | --- |
| `main` branch (push / dispatch) | `/` | `https://smudge1977.github.io/christmasdrop/` | [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) |
| Release tags (e.g. `v1`) | `/<tag>/` | `https://smudge1977.github.io/christmasdrop/v1/` | [`.github/workflows/deploy-version.yml`](.github/workflows/deploy-version.yml) |
| Pull requests | `/pr-<number>/` | `https://smudge1977.github.io/christmasdrop/pr-<number>/` | [`.github/workflows/deploy-qa.yml`](.github/workflows/deploy-qa.yml) |
| Non-`main` branches | `/branch/<slug>/` | `https://smudge1977.github.io/christmasdrop/branch/<slug>/` | [`.github/workflows/deploy-version.yml`](.github/workflows/deploy-version.yml) |

Historical tags, branches, or commits can also be published to a subpath via **Actions → Deploy Versioned Path (Tag / Branch) → Run workflow** (`ref` and optional `destination`).

One-time repository setup:
1. Open **Settings → Pages** in the GitHub repository.
2. Under **Build and deployment → Source**, choose **Deploy from a branch**, select **`gh-pages`** and **`/ (root)`**, and save.
3. Once pushed to `main`, the latest game is published at `https://smudge1977.github.io/christmasdrop/`.
