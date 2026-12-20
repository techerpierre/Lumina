#!/usr/bin/env bash
# Crée un tag vX.X.X et le pousse. GitHub Actions publie alors le site.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"

tag="${1:-}"
if [[ ! "$tag" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "Usage : ./scripts/deploy-tag.sh vX.X.X" >&2
  echo "Exemple : ./scripts/deploy-tag.sh v0.1.0" >&2
  exit 1
fi

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "Ce dossier n’est pas un dépôt git." >&2
  exit 1
fi

if [[ -n "$(git status --porcelain)" ]]; then
  echo "Le dépôt a des changements non commités. Committe-les avant de publier." >&2
  exit 1
fi

if git rev-parse -q --verify "refs/tags/$tag" >/dev/null; then
  echo "Le tag $tag existe déjà." >&2
  exit 1
fi

git tag -a "$tag" -m "Lumina $tag"
git push origin "refs/tags/$tag"
echo "Tag $tag poussé. Le workflow GitHub Pages se lance sur ce tag."
echo "Le site sera servi sous https://techerpierre.github.io/Lumina/ si le dépôt est techerpierre/Lumina."
