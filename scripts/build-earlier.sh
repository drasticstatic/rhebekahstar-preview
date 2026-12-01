#!/bin/sh
# build-earlier.sh: the time machine. Run by the preview's workflow, after the
# preview itself is built into out/.
#
# Every earlier version of the site is kept on the mirror as a branch named
# stop/<name>, exactly as it was. This puts each one under out/earlier/<name>/,
# so it is served at <preview>/earlier/<name>/:
#   - a stop with a package.json is a whole site: it is installed and built
#     again, told which folder it is served from;
#   - a stop without one is plain files, and is copied as it is.
# Each page of an earlier version is then given one line across its top that
# says what it is and links back to the newest (scripts/mark-earlier.mjs).
#
# A stop that will not build is left out, with a warning. It never stops the
# preview itself from being published.

set -eu

BASE="${NEXT_PUBLIC_BASE_PATH:-}"
[ -d out ] || { echo "build-earlier: there is no out/ folder. Build the preview first." >&2; exit 1; }

git fetch --quiet --depth 1 origin '+refs/heads/stop/*:refs/remotes/origin/stop/*' 2>/dev/null || {
  echo "build-earlier: no stop branches could be fetched. No earlier versions."
  exit 0
}

REFS=$(git for-each-ref --format='%(refname:short)' 'refs/remotes/origin/stop/')
[ -n "$REFS" ] || { echo "build-earlier: no earlier versions are kept yet."; exit 0; }

TOP=$(pwd -P)
for REF in $REFS; do
  NAME=${REF#origin/stop/}
  case "$NAME" in
    *[!a-z0-9-]* | "") echo "build-earlier: skipping an oddly named stop: $NAME"; continue ;;
  esac
  echo "== earlier/$NAME"
  WORK=$(mktemp -d)
  git archive "$REF" | tar -x -C "$WORK"
  DEST="$TOP/out/earlier/$NAME"
  mkdir -p "$DEST"
  if [ -f "$WORK/package.json" ]; then
    if (cd "$WORK" && npm ci --ignore-scripts --no-audit --no-fund >/dev/null 2>&1 &&
      NEXT_PUBLIC_PREVIEW=1 NEXT_PUBLIC_BASE_PATH="$BASE/earlier/$NAME" npm run build >/dev/null 2>&1) && [ -d "$WORK/out" ]; then
      cp -R "$WORK/out/." "$DEST/"
    else
      echo "::warning::The earlier version \"$NAME\" would not build, so it is left out of this publish."
      rmdir "$DEST" 2>/dev/null || true
      continue
    fi
  else
    (cd "$WORK" && find . -type f ! -path './.git*' ! -name '.nojekyll' -print) | while IFS= read -r FILE; do
      mkdir -p "$DEST/$(dirname "$FILE")"
      cp "$WORK/$FILE" "$DEST/$FILE"
    done
  fi
  node "$TOP/scripts/mark-earlier.mjs" "$DEST" "$BASE/"
done
