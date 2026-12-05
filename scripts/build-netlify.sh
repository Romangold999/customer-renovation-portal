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
test -f "$ROOT/netlify/_headers" && cp "$ROOT/netlify/_headers" "$DIST/_headers"
test -s "$DIST/index.html"
test -s "$DIST/portal-cloud.js"
test -s "$DIST/cloud-auth-ui.js"
test -s "$DIST/customer.html"
test -s "$DIST/customer.js"
test -s "$DIST/assets/supabase.js"
if find "$DIST" -type f | grep -E '(^|/)(backend|android|tests|\.git)(/|$)|\.env($|\.)'; then
  echo 'Unexpected private/development content in dist' >&2
  exit 2
fi
echo 'NETLIFY_DIST_OK'
find "$DIST" -maxdepth 2 -type f -printf '%P\n' | sort
