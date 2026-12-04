#!/usr/bin/env bash
set -Eeuo pipefail

: "${SERVER_HOST:?}" "${SERVER_USER:?}" "${SERVER_SSH_KEY:?}" "${SERVER_SSH_FINGERPRINT:?}" "${SERVER_PORT:?}"
: "${GHCR_TOKEN:?}" "${GHCR_USERNAME:?}" "${SOURCE_IMAGE:?}" "${ALIYUN_REGISTRY:?}"
: "${ALIYUN_REGISTRY_USER:?}" "${ALIYUN_REGISTRY_PASSWORD:?}" "${ALIYUN_IMAGE:?}" "${EXPECTED_REVISION:?}"

if [[ ! ${SERVER_SSH_FINGERPRINT} =~ ^SHA256:[A-Za-z0-9+/]{43}$ ||
      ! ${SERVER_HOST} =~ ^[A-Za-z0-9:][A-Za-z0-9.:-]*$ ||
      ! ${SERVER_PORT} =~ ^[0-9]{1,5}$ ]]; then
  echo "Configure the trusted production SSH host and fingerprint before mirroring." >&2
  exit 1
fi

work_dir="$(mktemp -d)"
trap 'rm -rf -- "${work_dir}"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
umask 077
printf '%s\n' "${SERVER_SSH_KEY}" > "${work_dir}/key"
unset SERVER_SSH_KEY

ssh-keyscan -T 10 -p "${SERVER_PORT}" "${SERVER_HOST}" > "${work_dir}/scanned"
while IFS= read -r host_key; do
  if read -r _ fingerprint _ < <(ssh-keygen -l -E sha256 -f - <<< "${host_key}") &&
    [[ ${fingerprint} == "${SERVER_SSH_FINGERPRINT}" ]]; then
    printf '%s\n' "${host_key}" >> "${work_dir}/known_hosts"
  fi
done < "${work_dir}/scanned"
if [[ ! -s ${work_dir}/known_hosts ]]; then
  echo "Production SSH host key does not match the configured fingerprint." >&2
  exit 1
fi

ssh_options=(
  -F /dev/null -i "${work_dir}/key" -p "${SERVER_PORT}"
  -o BatchMode=yes -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes
  -o GlobalKnownHostsFile=/dev/null -o UserKnownHostsFile="${work_dir}/known_hosts"
  -o ConnectTimeout=15 -o ServerAliveInterval=15 -o ServerAliveCountMax=3
  -l "${SERVER_USER}" -T
)
remote_script="$(base64 -w0 "$(dirname "${BASH_SOURCE[0]}")/mirror-image.sh")"
remote_mirror() {
  timeout --kill-after=10s "$2" ssh "${ssh_options[@]}" "${SERVER_HOST}" \
    "bash -c \"\$(printf '%s' '${remote_script}' | base64 -d)\" -- $1"
}
send_credentials() {
  printf '%s\0' "$1" "${GHCR_USERNAME}" "${ALIYUN_REGISTRY}" "${ALIYUN_REGISTRY_USER}" \
    "${ALIYUN_REGISTRY_PASSWORD}" "${SOURCE_IMAGE}" "${ALIYUN_IMAGE}" "${EXPECTED_REVISION}"
}

if send_credentials "${GHCR_TOKEN}" | remote_mirror direct 8m; then
  exit 0
else
  status=$?
  [[ ${status} == 75 ]] || exit "${status}"
fi

echo "Downloading the immutable GHCR digest on the GitHub runner."
version=v0.20.6
crane_archive="${work_dir}/crane.tgz"
curl --proto '=https' --tlsv1.2 --fail --silent --show-error --location \
  --connect-timeout 10 --max-time 90 --retry 2 --retry-max-time 180 --output "${crane_archive}" \
  "https://github.com/google/go-containerregistry/releases/download/${version}/go-containerregistry_Linux_x86_64.tar.gz"
printf '%s  %s\n' c1d593d01551f2c9a3df5ca0a0be4385a839bd9b86d4a76e18d7b17d16559127 "${crane_archive}" |
  sha256sum --check
tar -xf "${crane_archive}" -C "${work_dir}" crane

export DOCKER_CONFIG="${work_dir}/docker"
crane_bin="${work_dir}/crane"
printf '%s' "${GHCR_TOKEN}" |
  timeout 45s "${crane_bin}" auth login ghcr.io --username "${GHCR_USERNAME}" --password-stdin >/dev/null
unset GHCR_TOKEN
timeout --kill-after=10s 5m "${crane_bin}" pull --format=oci "${SOURCE_IMAGE}" "${work_dir}/image" 2>&1 |
  sed -uE 's#(https?://[^[:space:]"?]+)\?[^[:space:]"]+#\1?[redacted]#g'

digest="${SOURCE_IMAGE##*@}"
# The OCI layout may wrap a manifest or index. Keep the registry object
# identified by the published digest as the single entry when pushing.
jq -e --arg digest "${digest}" '.manifests | length == 1 and .[0].digest == $digest' "${work_dir}/image/index.json" >/dev/null
echo "Transferring the OCI image to the production host over SSH."
{
  send_credentials ""
  tar -cf - --checkpoint=2560 --checkpoint-action='echo=Read %T' -C "${work_dir}/image" .
} | remote_mirror staged 23m
