#!/bin/sh
# Container entry on the Scaffoldes platform: turn the secret files into the variables
# the app reads, then run the given command. Used by docker-compose.platform.yml only.
#
# Every regular file in SECRETS_DIR becomes one variable: the file name in upper case
# is the name, the content without its last line break is the value. So the file
# admin_password becomes ADMIN_PASSWORD. Nothing is printed.
set -eu

SECRETS_DIR="${SECRETS_DIR:-/run/christmas-game-secrets}"

if [ ! -d "$SECRETS_DIR" ]; then
  echo "[env-from-files] FAIL: $SECRETS_DIR does not exist" >&2
  exit 1
fi

for file in "$SECRETS_DIR"/*; do
  [ -f "$file" ] || continue
  name="$(basename "$file" | tr 'a-z' 'A-Z')"
  case "$name" in
    *[!A-Z0-9_]* | [0-9]*) continue ;; # not a variable name: a backup copy, a dotfile
  esac
  export "$name=$(cat "$file")"
done

if [ -z "${ADMIN_PASSWORD:-}" ]; then
  echo "[env-from-files] FAIL: $SECRETS_DIR/admin_password is missing or empty" >&2
  exit 1
fi

exec "$@"
