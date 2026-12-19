#!/usr/bin/env bash
# Render the full K3s manifest set (app + monitoring) into a single file.
# Usage: scripts/render-k8s.sh <backend-image> <frontend-image> <tag> <out-file>
# Example:
#   scripts/render-k8s.sh ghcr.io/me/app-backend ghcr.io/me/app-frontend 3f2c1ab out/rendered.yaml
set -euo pipefail

BACKEND_IMAGE="${1:?backend image}"
FRONTEND_IMAGE="${2:?frontend image}"
TAG="${3:?image tag}"
OUT="${4:?output file}"

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

cp -r "$ROOT/kubernetes/." "$WORK/"
mkdir -p "$WORK/files"
cp "$ROOT/database/init.sql" "$WORK/files/init.sql"
cp "$ROOT/monitoring/grafana/dashboards/nexus-taskflow.json" "$WORK/files/nexus-taskflow.json"

sed -i \
  -e "s|newName: IMAGE_BACKEND|newName: ${BACKEND_IMAGE}|" \
  -e "s|newName: IMAGE_FRONTEND|newName: ${FRONTEND_IMAGE}|" \
  -e "s|newTag: IMAGE_TAG|newTag: \"${TAG}\"|g" \
  "$WORK/kustomization.yaml"

mkdir -p "$(dirname "$OUT")"
kubectl kustomize "$WORK" > "$OUT"

# Fail loudly if any placeholder survived rendering
if grep -qE 'IMAGE_(BACKEND|FRONTEND|TAG)' "$OUT"; then
  echo "ERROR: unresolved image placeholder in $OUT" >&2
  exit 1
fi
echo "Rendered $(grep -c '^kind:' "$OUT") objects -> $OUT"
