#!/usr/bin/env bash
set -Eeuo pipefail

destination="${1:?image context directory is required}"
root="$(pwd)"

for required in \
  "${root}/public" \
  "${root}/.next/standalone" \
  "${root}/.next/static" \
  "${root}/Dockerfile"; do
  if [[ ! -e ${required} ]]; then
    echo "Missing ${required}. Run the Next.js standalone build before packaging the image." >&2
    exit 1
  fi
done

rm -rf "${destination}"
mkdir -p "${destination}/.next"
cp "${root}/Dockerfile" "${destination}/Dockerfile"
cp -R "${root}/public" "${destination}/public"
cp -R "${root}/.next/standalone" "${destination}/.next/standalone"
cp -R "${root}/.next/static" "${destination}/.next/static"
