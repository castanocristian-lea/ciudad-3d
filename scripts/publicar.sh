#!/bin/bash
# Arma el sitio con base /ciudad-3d/ y lo sube a la rama gh-pages (GitHub Pages lo sirve en
# https://castanocristian-lea.github.io/ciudad-3d/ un minuto después). Uso: bash scripts/publicar.sh
set -e
# El build usa rolldown-vite (Rust, ~2 s): con Rollup el tree-shaking de este código tardaba 15+ min (28/12/2026)
cd "$(dirname "$0")/.."
D=$(mktemp -d)
node scripts/patch-r3f.mjs >/dev/null && GH_PAGES=1 node node_modules/rolldown-vite/bin/vite.js build --outDir "$D" --emptyOutDir --logLevel error
touch "$D/.nojekyll"
cd "$D"
git init -q -b gh-pages
git add -A
git commit -qm "Publicar sitio $(date '+%Y-%m-%d %H:%M')"
git push -qf https://github.com/castanocristian-lea/ciudad-3d.git gh-pages
echo "Publicado: https://castanocristian-lea.github.io/ciudad-3d/"
