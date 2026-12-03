#!/bin/sh
# Weekly security refresh, run by cron on the server (see LAUNCH.md): rebuild the app image from a freshly
# pulled base with every Debian security update (Chromium, Ghostscript, LibreOffice), then swap containers.
# If any step fails the old container keeps running. Log: ~/weekly-rebuild.log
set -eu
cd "$HOME/pdfturtle"
echo "=== $(date -u) start"
git pull -q
docker compose -f infra/aws/compose.yaml build --pull --no-cache app
docker compose -f infra/aws/compose.yaml pull caddy
docker compose -f infra/aws/compose.yaml up -d
docker image prune -f
docker builder prune -f
echo "=== $(date -u) done: $(git log --oneline -1)"
