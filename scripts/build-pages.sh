#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DIST="$ROOT/dist"
rm -rf "$DIST"
mkdir -p "$DIST/assets"
for file in index.html customer.html customer.js app.js cloud-auth-ui.js portal-cloud.js supabase-config.js styles.css sw.js manifest.webmanifest; do
  test -f "$ROOT/$file" || { echo "Missing required frontend file: $file" >&2; exit 1; }
  cp "$ROOT/$file" "$DIST/$file"
done
cp -R "$ROOT/assets/." "$DIST/assets/"
: > "$DIST/.nojekyll"
for file in index.html customer.html customer.js app.js cloud-auth-ui.js portal-cloud.js supabase-config.js styles.css sw.js manifest.webmanifest assets/supabase.js assets/icon.svg assets/icon-192.png assets/icon-512.png; do
  test -s "$DIST/$file" || { echo "Missing or empty Pages artifact file: $file" >&2; exit 1; }
done
test -f "$DIST/.nojekyll" || { echo 'Missing .nojekyll' >&2; exit 1; }
if find "$DIST" -type f | grep -E '(^|/)(backend|android|tests|\.git)(/|$)|\.env($|\.)'; then
  echo 'Unexpected backend/development content in Pages artifact' >&2
  exit 2
fi
echo 'GITHUB_PAGES_DIST_OK'
find "$DIST" -maxdepth 2 -type f -printf '%P\n' | sort
