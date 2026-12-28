#!/bin/sh
set -eu
base="$(cd "$(dirname "$0")" && pwd -P)"
exec sh "$base/../../../integrations/lemo-opuscar/setup.sh" "$@"
