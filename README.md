# Dhivehi Fishing (web v1, 17 Dec 2026)

Standalone fishing web app, separate from Dhivehi Weather.
Repo: `kodibro/dhivehifishing` → https://kodibro.github.io/dhivehifishing/
Design matched to Dhivehi Weather v2 (dark navy glass, gold/yellow, teal) 17 Dec 2026.

- `index.html` + `style.css` + `app.js` + `places.js` — verdict, sea now,
  best 3 hours + hour grades, tap-a-fish guide, methods, 7 days, safety.
- `chart.html` + `leaflet/` — FAD chart (62 tuna + 40 sport), harbours,
  vessel speeds, NOT FOR NAVIGATION, FAD PDFs.
- Data: Open-Meteo forecast + marine live in browser, 15-min cache,
  429 never retried. Alert strip reads MMS gov feed read-only from
  dhivehi-weather site. No Windy, no Rainbow, no cameras.
- Dhivehi default, English toggle, MV Faseyha. Approved wording:
  verdict phrases, fish names, safety line. All other Dhivehi is
  draft for Kodi to correct.
