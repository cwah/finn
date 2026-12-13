# Runs under /bin/sh on Render or against a local pb_data for rehearsal.
set -eu
umask 077
root=$1
target=$2
mkdir -p "$root/releases"
cd "$root"
mkdir .deploy-lock || { echo 'Deployment already locked' >&2; exit 1; }
trap 'rm -f .deploy-lock/next; rmdir .deploy-lock' EXIT
current=sample
previous=none
if [ -f active ]; then read -r current previous < active; fi

verify() (
  [ "$1" != sample ] || exit 0
  case "$1" in ''|*[!a-f0-9]*) exit 1;; esac
  [ "${#1}" = 64 ] || exit 1
  cd "$2"
  printf '%s  SHA256SUMS\n' "$1" | sha256sum -c -
  sha256sum -c SHA256SUMS
)

if [ "$target" = rollback ]; then
  [ "$previous" != none ] || { echo 'No previous release' >&2; exit 1; }
  target=$previous
  verify "$target" "releases/$target"
else
  stage=$(mktemp -d ./releases/.upload.XXXXXX)
  trap 'rm -rf "$stage"; rm -f .deploy-lock/next; rmdir .deploy-lock' EXIT
  tar -xf - -C "$stage"
  verify "$target" "$stage"
  if [ -d "releases/$target" ]; then
    verify "$target" "releases/$target"
  else
    mv "$stage" "releases/$target"
  fi
fi
if [ "$target" != "$current" ]; then
  printf '%s %s\n' "$target" "$current" > .deploy-lock/next
  mv .deploy-lock/next active
fi
echo "Active release: $target"
