#!/usr/bin/env bash
# Prepare the folders and the secret of the christmas-game app on the Scaffoldes platform.
# Run as root on the server before the first deploy. Safe to run again: it never
# overwrites a secret and never touches the recipients data.
#
#   sudo bash platform/prepare.sh
#
# It makes the admin password (letters and digits) if it does not exist yet. Read it with
#   sudo cat /srv/fast/christmas-game/secrets/admin_password
set -euo pipefail

ROOT=/srv/fast/christmas-game
HERE="$(cd "$(dirname "$0")" && pwd)"
# The container runs as the image's "node" user.
APP_UID=1000
APP_GID=1000

# The one group that may read the secrets. The compose file owns the number.
secrets_gid="$(grep -A1 'group_add:' "$HERE/../docker-compose.platform.yml" | sed -n 2p | tr -dc '0-9')"
if [ -z "$secrets_gid" ]; then
  echo "[christmas-game-prepare] FAIL: no group_add number found in docker-compose.platform.yml" >&2
  exit 1
fi

install -d -m 755 "$ROOT"
install -d -m 750 -o root -g "$secrets_gid" "$ROOT/secrets"
# Recipients, tokens and QR codes: the app's user only.
install -d -m 700 -o "$APP_UID" -g "$APP_GID" "$ROOT/state"

created=0
make_secret() { # file name, command that prints the value
  local file="$ROOT/secrets/$1"
  if [ ! -f "$file" ]; then
    (umask 077 && "${@:2}" | tr -d '\n' >"$file")
    created=$((created + 1))
  fi
}
letters_and_digits() { openssl rand -base64 48 | tr -d '\n=+/' | cut -c1-32; }
make_secret admin_password letters_and_digits

# Every secret, also one put there by hand: root and the group only.
find "$ROOT/secrets" -type f -exec chown root:"$secrets_gid" {} + -exec chmod 640 {} +

if [ ! -s "$ROOT/secrets/admin_password" ]; then
  echo "[christmas-game-prepare] FAIL: $ROOT/secrets/admin_password is empty" >&2
  exit 1
fi
open_to_all="$(find "$ROOT/secrets" -perm /007 | wc -l)"
present="$(find "$ROOT/secrets" -type f | wc -l)"
echo "[christmas-game-prepare] OK root=$ROOT secrets_created=$created secrets_present=$present secrets_group=$secrets_gid state_owner=$APP_UID open_to_all=$open_to_all"
echo "[christmas-game-prepare] admin password: sudo cat $ROOT/secrets/admin_password"
