#!/bin/sh
set -eu
exec python3 "$(dirname "$0")/upload_unwrapped.py" "$@"
