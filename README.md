# CalorieLens

CalorieLens is a fast, privacy-first, zero-dependency nutrition tracker and AI meal photo analyzer built with vanilla HTML, CSS, and JavaScript. It works offline out of the box—either by opening `index.html` directly or via the included PowerShell static server.

## Key Features

- **AI Meal Photo Recognition**: Snap or upload a photo of your plate to identify individual dishes, estimate portion weights, and calculate calories, protein, carbs, fat, and fiber—with editable line items before saving.
- **Offline Demo Mode**: Works immediately with no API key using 4 built-in sample meals (including Indonesian and Western bowls) and smart filename/meal estimation fallbacks.
- **120+ International & Indonesian Food Database**: Searchable local database (`js/food-db.js`) covering international diet staples and Indonesian / Southeast Asian favorites (*Nasi Merah*, *Dada Ayam Bakar*, *Tempe Kukus*, *Gado-Gado*, *Soto Ayam*, *Rendang Sapi*, *Sate Ayam*, etc.).
- **Pure SVG Analytics & Charts**: Responsive, zero-library SVG charts (`js/charts.js`) for your daily calorie ring, 7–14 day calorie adherence trend, macro calorie donut, and body-weight progress.
- **BMR & TDEE Target Calculator**: Built-in Mifflin-St Jeor calculator that adapts your daily calorie and macro targets based on age, sex, height, weight, activity level, and goal (lose, maintain, or gain).
- **100% Local Storage**: Meal logs, weight check-ins, profile settings, and optional API keys stay in your browser's `localStorage` with JSON export/import support.

## Architecture

- **Zero external dependencies**: No npm, no build step, no bundlers, and no external JS charting or UI libraries.
- **Dual-protocol compatible**: Runs identically over `file://` and `http://localhost:8080`.
- **Clean global namespace** (`window.CalorieLens`):
  - `js/food-db.js` — Food database (`ITEMS`), sample meals (`SAMPLE_MEALS`), and token-ranked search (`search`, `getById`, `getCategories`).
  - `js/charts.js` — Pure SVG string renderers (`renderCalorieRing`, `renderCalorieTrend`, `renderMacroDonut`, `renderWeightChart`).
  - `start-server.ps1` — Zero-dependency Windows PowerShell 5.1 HTTP static server.

## How to Run

### Option 1: Open Directly
Double-click `index.html` (or open it in any modern browser). Everything—including the food database, SVG charts, sample meals, and local storage—works over `file://`.

### Option 2: Local PowerShell Server (Recommended)
Run the included PowerShell server from the project folder:

```powershell
.\start-server.ps1
```

Or specify a custom port:

```powershell
.\start-server.ps1 -Port 3000
```

Then open [http://localhost:8080/](http://localhost:8080/) in your browser. Press `Ctrl+C` in the terminal to stop the server.

## Enabling Real AI Photo Recognition

By default, CalorieLens runs in **Demo Mode** so you can test photo logging without any account or key. To analyze your own meal photos with real multimodal AI:

1. **Google Gemini (Free Tier Available)**:
   - Visit [Google AI Studio](https://aistudio.google.com/apikey) and create a free API key.
   - Open CalorieLens **Settings**, choose **Google Gemini**, paste your API key, and save.
2. **OpenAI or OpenAI-Compatible Endpoint**:
   - In **Settings**, select **OpenAI / Compatible**, provide your API key (and custom base URL if using a compatible provider), and save.

Your key is stored only in your browser's `localStorage` and sent directly from your browser to the chosen AI API when you analyze a photo.

## How Offline Demo Mode & BMR/TDEE Work

- **Offline Demo Mode**: Includes 4 rich sample meals with embedded SVG plate previews (`Grilled Salmon & Avocado Quinoa Bowl`, `Nasi Merah, Dada Ayam Panggang & Tempe`, `Grilled Chicken Caesar Salad`, and `Overnight Berry & Chia Protein Oats`). Uploading a custom photo in Demo Mode produces an instant, editable mock breakdown so you can adjust items or swap foods from the local database.
- **BMR & TDEE Calculator**: Uses the **Mifflin-St Jeor** equation to estimate Basal Metabolic Rate (BMR), multiplies by your selected activity factor (`1.2` sedentary up to `1.9` very active) to get Total Daily Energy Expenditure (TDEE), and applies a safe calorie offset for fat loss or lean gain along with balanced protein, carb, and fat targets.
