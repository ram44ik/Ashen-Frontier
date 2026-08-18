# Ashen Frontier: Expedition

This is a pure HTML5 2D top-down RPG designed to be published on Yandex Games.

## Project Structure
The `game/` folder contains the fully self-contained HTML5 application. There are no external dependencies, no server-side backend required, and no build steps (no npm, webpack, or vite).

## How to Run Locally

You can test the game using any static HTTP server. Python is the easiest method if you have it installed:

1. Open a terminal and navigate to this folder:
   ```bash
   cd game
   ```
2. Start the local server:
   ```bash
   python -m http.server 8000
   ```
3. Open your web browser and go to: [http://localhost:8000](http://localhost:8000)

## Zipping for Yandex Games

To publish this game to Yandex Games, you must create a ZIP archive containing **only** the contents of this `game/` directory.

**Important Instructions:**
1. Navigate *inside* the `game/` folder.
2. Select all files and folders (including `index.html`, `js/`, `styles/`, `assets/`, `data/`).
3. Compress these items into a `.zip` file.
4. **DO NOT** zip the parent folder itself. The `index.html` file **MUST** be at the absolute root of the ZIP archive.
5. **DO NOT** include any Android wrapper files (`app/`, `build.gradle.kts`, `metadata.json`, etc.) in your final ZIP archive. The ZIP should only contain static web files.

## Game Mechanics & Data Semantics

For the current prototype stage, it is important to understand the deliberate distinction between physical items and abstract scores:

* **`inventory.scrap_metal`**: This is a physical item stored in the player's inventory, intended for future crafting or trading systems.
* **`collectedResources`**: This is an abstract global reward/wealth score.
* **Quest Rewards**: When a quest grants a reward, it increases the abstract `collectedResources` score, but it **does not** add physical `scrap_metal` to the inventory.
* **Scrap Pickups**: When the player picks up scrap metal in the world, it adds to **both** `inventory.scrap_metal` (as a physical item) and `collectedResources` (as an abstract score).

This distinction is intentional for the current phase of development.
