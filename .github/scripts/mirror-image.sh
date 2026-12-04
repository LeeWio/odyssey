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
export NO_PROXY='*' no_proxy='*'

printf '%s' "${GHCR_TOKEN}" |
  "${crane_bin}" auth login ghcr.io --username "${GHCR_USERNAME:-LeeWio}" --password-stdin >/dev/null
printf '%s' "${ALIYUN_REGISTRY_PASSWORD}" |
  "${crane_bin}" auth login "${ALIYUN_REGISTRY}" --username "${ALIYUN_REGISTRY_USER}" --password-stdin >/dev/null

revision_image="${ALIYUN_IMAGE}:${EXPECTED_REVISION}"
copy_log="${config_dir}/crane-copy.log"
report_copy_log() {
  # Registry redirects may contain signed query parameters.
  sed -E 's#(https?://[^[:space:]"?]+)\?[^[:space:]"]+#\1?[redacted]#g' "${copy_log}" >&2
}

echo "Mirroring the published GHCR digest over the direct connection."
if "${crane_bin}" copy "${SOURCE_IMAGE}" "${revision_image}" 2>"${copy_log}"; then
  report_copy_log
else
  copy_status=$?
  report_copy_log
  # Match the final source transport error. Aliyun uploads always use the direct path.
  source_url='"https://(ghcr\.io|pkg-containers\.githubusercontent\.com)/[^"]*":'
  network_error='\bEOF\b|timeout|timed out|deadline exceeded|connection (reset|refused)|broken pipe|no such host|server misbehaving|temporary failure in name resolution|network is unreachable|no route to host'
  if ! grep -Eiq "^Error:.*(Get|Head) ${source_url}.*(${network_error})" "${copy_log}"; then
    exit "${copy_status}"
  fi

  echo "The direct GHCR connection failed. Retrying once through the proxy."
  proxy="${GHCR_PROXY:-http://127.0.0.1:7890}"
  no_proxy_hosts="${ALIYUN_REGISTRY},localhost,127.0.0.1"
  HTTPS_PROXY="${proxy}" https_proxy="${proxy}" HTTP_PROXY="${proxy}" http_proxy="${proxy}" \
    NO_PROXY="${no_proxy_hosts}" no_proxy="${no_proxy_hosts}" \
    "${crane_bin}" copy "${SOURCE_IMAGE}" "${revision_image}" 2>"${copy_log}" || {
    copy_status=$?
    report_copy_log
    exit "${copy_status}"
  }
  report_copy_log
fi

copied="$("${crane_bin}" digest --full-ref "${revision_image}")"
if [[ ${copied} != "${ALIYUN_IMAGE}@${SOURCE_IMAGE#*@}" ]]; then
  echo "Aliyun digest does not match the published GHCR digest." >&2
  exit 1
fi
"${crane_bin}" tag "${copied}" latest
echo "Mirrored ${copied}"
