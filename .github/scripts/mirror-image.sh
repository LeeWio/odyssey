#!/usr/bin/env bash
set -Eeuo pipefail

mode="${1:?mirror mode is required}"
for name in GHCR_TOKEN GHCR_USERNAME ALIYUN_REGISTRY ALIYUN_REGISTRY_USER ALIYUN_REGISTRY_PASSWORD SOURCE_IMAGE ALIYUN_IMAGE EXPECTED_REVISION; do
  IFS= read -r -d '' "${name}"
done

digest="${SOURCE_IMAGE##*@}"
if [[ ${SOURCE_IMAGE} != "ghcr.io/leewio/odyssey-web@${digest}" ||
      ! ${digest} =~ ^sha256:[0-9a-f]{64}$ ||
      ! ${EXPECTED_REVISION} =~ ^[0-9a-f]{40}$ ]]; then
  echo "Invalid source image digest or revision." >&2
  exit 1
fi

crane_bin="${HOME}/bin/crane"
if [[ ! -x ${crane_bin} ]]; then
  echo "Install ${crane_bin} before mirroring the image." >&2
  exit 1
fi

work_dir="$(mktemp -d)"
trap 'rm -rf -- "${work_dir}"' EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

export DOCKER_CONFIG="${work_dir}/docker"
export NO_PROXY='*' no_proxy='*'
# Aliyun previously reset an HTTP/2 PATCH while handling a layer upload.
export GODEBUG=http2client=0

printf '%s' "${ALIYUN_REGISTRY_PASSWORD}" |
  timeout 45s "${crane_bin}" auth login "${ALIYUN_REGISTRY}" --username "${ALIYUN_REGISTRY_USER}" --password-stdin >/dev/null

revision_image="${ALIYUN_IMAGE}:${EXPECTED_REVISION}"
digest_image="${ALIYUN_IMAGE}@${digest}"
copy_log="${work_dir}/transfer.log"
redact_urls() {
  sed -uE 's#(https?://[^[:space:]"?]+)\?[^[:space:]"]+#\1?[redacted]#g'
}
transfer() {
  "$@" 2>&1 | tee "${copy_log}" | redact_urls
}
transport_error() {
  grep -Eiq '^Error:.*(EOF|timed? ?out|deadline exceeded|connection (reset|refused)|broken pipe|no such host|server misbehaving|temporary failure in name resolution|network is unreachable|no route to host|PROTOCOL_ERROR|(HTTP[^ ]*|status code) (429|50[0234]))' "${copy_log}"
}

case "${mode}" in
  direct)
    printf '%s' "${GHCR_TOKEN}" |
      timeout 45s "${crane_bin}" auth login ghcr.io --username "${GHCR_USERNAME}" --password-stdin >/dev/null

    echo "Copying the published GHCR digest directly (five-minute limit)."
    if transfer timeout --kill-after=10s 5m "${crane_bin}" copy "${SOURCE_IMAGE}" "${revision_image}"; then
      :
    else
      status=$?
      if [[ ${status} == 124 || ${status} == 137 ]] || transport_error; then
        echo "The direct mirror timed out or encountered a transport error." >&2
        exit 75
      fi
      exit "${status}"
    fi
    ;;
  staged)
    echo "Receiving the verified runner archive over SSH."
    mkdir "${work_dir}/image"
    # The SSH stream contains a tar created from crane's OCI directory, with
    # the manifest and blobs in their original registry format.
    timeout --kill-after=10s 12m tar -xf - -C "${work_dir}/image"
    manifest="${work_dir}/image/blobs/sha256/${digest#sha256:}"
    if ! printf '%s  %s\n' "${digest#sha256:}" "${manifest}" | sha256sum --status --check; then
      echo "The received OCI manifest does not match the published GHCR digest." >&2
      exit 1
    fi
    echo "Uploading the staged digest to Aliyun over HTTP/1.1."
    if transfer timeout --kill-after=10s 4m "${crane_bin}" push "${work_dir}/image" "${revision_image}"; then
      :
    else
      status=$?
      if [[ ${status} != 124 && ${status} != 137 ]] && ! transport_error; then
        exit "${status}"
      fi
      echo "Retrying the interrupted Aliyun upload once."
      sleep 5
      transfer timeout --kill-after=10s 4m "${crane_bin}" push "${work_dir}/image" "${revision_image}"
    fi
    ;;
  *)
    echo "Invalid mirror mode." >&2
    exit 1
    ;;
esac

copied="$(timeout 45s "${crane_bin}" digest --full-ref "${revision_image}")"
if [[ ${copied} != "${digest_image}" ]]; then
  echo "Aliyun digest does not match the published GHCR digest." >&2
  exit 1
fi
timeout 45s "${crane_bin}" tag "${copied}" latest
echo "Mirrored ${copied}"
