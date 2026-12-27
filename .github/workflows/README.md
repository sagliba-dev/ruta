# RUTA v4

Open `index.html` in a browser (or `python3 -m http.server`), or run `python3 build.py` to get the single file `dist/RUTA-v4.html`.

```
ruta/
├─ index.html                      page markup, loads every file below in order
├─ build.py                        bundles everything into dist/RUTA-v4.html
└─ src/
   ├─ css/
   │  ├─ layout/   base.css, responsive.css
   │  ├─ ui/       modal-toast.css, lists-tables.css, settings-theme.css, v4-fixes.css
   │  ├─ map/      base-map.css, markers-popups.css
   │  ├─ guide/    hud.css, live-guide.css
   │  └─ auth/     auth.css
   └─ js/
      ├─ config/   data.js            stops, categories, LIMITS (km and days caps)
      ├─ core/     state.js, settings.js, rules.js, geo.js
      ├─ planner/  engine.js (route generator), recalc-edit-share.js
      ├─ routing/  osrm.js            fast road routing, twisty/hazard picking, progress card
      ├─ map/      gps.js, map.js, controls.js
      ├─ guide/    guide-and-reviews.js   live GPS guide and ride reviews
      ├─ reviews/  score-and-sentiment.js
      ├─ auth/     accounts.js
      ├─ ui/       render.js, nav.js, modals.js
      └─ main.js                      startup
```
Script and stylesheet order in `index.html` matters: files share one global scope, so keep the order.
