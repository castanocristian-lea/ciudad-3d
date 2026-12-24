#!/bin/bash
# Arma el sitio con base /ciudad-3d/ y lo sube a la rama gh-pages (GitHub Pages lo sirve en
# https://castanocristian-lea.github.io/ciudad-3d/ un minuto después). Uso: bash scripts/publicar.sh
set -e
cd "$(dirname "$0")/.."
D=$(mktemp -d)
node scripts/patch-r3f.mjs >/dev/null && GH_PAGES=1 node_modules/.bin/vite build --outDir "$D" --emptyOutDir --logLevel error
touch "$D/.nojekyll"
cd "$D"
git init -q -b gh-pages
git add -A
git commit -qm "Publicar sitio $(date '+%Y-%m-%d %H:%M')"
git push -qf https://github.com/castanocristian-lea/ciudad-3d.git gh-pages
echo "Publicado: https://castanocristian-lea.github.io/ciudad-3d/"
