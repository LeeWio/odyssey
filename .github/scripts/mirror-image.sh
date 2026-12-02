#!/usr/bin/env bash
set -Eeuo pipefail

: "${GHCR_TOKEN:?}" "${ALIYUN_REGISTRY:?}" "${ALIYUN_REGISTRY_USER:?}" "${ALIYUN_REGISTRY_PASSWORD:?}"
: "${SOURCE_IMAGE:?}" "${ALIYUN_IMAGE:?}" "${EXPECTED_REVISION:?}"

[[ ${SOURCE_IMAGE} =~ @sha256:[0-9a-f]{64}$ ]] &&
  [[ ${EXPECTED_REVISION} =~ ^[0-9a-f]{40}$ ]] || {
    echo "Invalid source digest or revision" >&2
    exit 1
  }

crane_bin="${HOME}/bin/crane"
if [[ ! -x ${crane_bin} ]]; then
  echo "Install ${crane_bin} before mirroring the image." >&2
  exit 1
fi

config_dir="$(mktemp -d)"
cleanup() {
  rm -rf "${config_dir}"
}
trap cleanup EXIT

export DOCKER_CONFIG="${config_dir}"
# Pull GHCR through the local proxy. Leave Aliyun on the direct domestic path.
export HTTPS_PROXY="${GHCR_PROXY:-http://127.0.0.1:7890}"
export HTTP_PROXY="${HTTPS_PROXY}"
export NO_PROXY="${ALIYUN_REGISTRY},localhost,127.0.0.1"

printf '%s' "${GHCR_TOKEN}" |
  "${crane_bin}" auth login ghcr.io --username "${GHCR_USERNAME:-LeeWio}" --password-stdin >/dev/null
printf '%s' "${ALIYUN_REGISTRY_PASSWORD}" |
  "${crane_bin}" auth login "${ALIYUN_REGISTRY}" --username "${ALIYUN_REGISTRY_USER}" --password-stdin >/dev/null

"${crane_bin}" copy "${SOURCE_IMAGE}" "${ALIYUN_IMAGE}:${EXPECTED_REVISION}"
"${crane_bin}" copy "${SOURCE_IMAGE}" "${ALIYUN_IMAGE}:latest"
copied="$("${crane_bin}" digest --full-ref "${ALIYUN_IMAGE}:${EXPECTED_REVISION}")"
if [[ ${copied} != "${ALIYUN_IMAGE}@${SOURCE_IMAGE#*@}" ]]; then
  echo "Aliyun digest does not match the published GHCR digest." >&2
  exit 1
fi
echo "Mirrored ${copied}"
