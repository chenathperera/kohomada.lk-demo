# Kohomada.lk local discovery demo

A responsive concept homepage for discovering fictional local businesses in Sri Lanka. The supplied Kohomada illustration is used as the brand image and hero artwork.

## Run locally

Requires Node.js 20 or later. No package installation is required.

```bash
npm start
```

Open http://localhost:4173. Run `npm run build` for JavaScript syntax checks.

## Demo interactions

- Choose a town and browse the sample local directory.
- Search by business, category, service, or town with autocomplete and saved recent queries.
- Filter by town/category and sort by organic rank or distance.
- Switch between list, interactive OSM map, and desktop split layouts. Numbered Leaflet markers open fictional business details and Google Maps directions.
- Use browser location to calculate distances. If permission is denied, choose a town manually.
- Pick a map coordinate when adding a locally stored fictional business listing.
- Save favourites in browser local storage.
- Open demo information dialogs from business and owner actions.
- Resize the browser to view mobile navigation and card layouts.

Business listings, images and review counts are fictional sample content. The React Leaflet modules are loaded through an import map from esm.sh. Their module source, Leaflet stylesheet, OSM map tiles, Unsplash images and Google Fonts need an internet connection. OSM tile attribution is shown on the map. The supplied logo illustration is served locally from `public/kohomada-brand.png`.

## Deployment

The root `vercel.json` provides an SPA-style fallback to `index.html`. Import the project directory into Vercel and deploy as a static site.
