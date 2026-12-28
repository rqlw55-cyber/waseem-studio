#!/usr/bin/env bash
# يبني الواجهة وحزمة الخادم داخل مستودع الاستضافة: install.sh <مجلد app في الاستضافة>
set -euo pipefail
here="$(cd "$(dirname "$0")/../.." && pwd)"; out="$1"; cd "$here"
test -f deploy/worker/admin.ts || { echo 'أنشئ deploy/worker/admin.ts أولًا'; exit 1; }
npx vite build >/dev/null
rm -rf "$out/public" "$out/src" "$out/tests" "$out/scripts/check-logic.mjs" "$out/vitest.config.ts"; mkdir -p "$out/public" "$out/src"
cp -r dist/. "$out/public/"
path="$(sed -nE "s/.*ADMIN_PATH = '([A-Za-z0-9-]+)'.*/\1/p" deploy/worker/admin.ts)"; test -n "$path" || { echo 'ADMIN_PATH ناقص'; exit 1; }
mv "$out/public/admin.html" "$out/public/$path.html"
npx esbuild deploy/worker/worker.ts --bundle --format=esm --target=es2022 --charset=utf8 --external:cloudflare:workers --outfile="$out/src/worker.js" --log-level=warning
