# ENG-20261204 Reuse unchanged production image layers

Four successive GHCR images had different digests for the same 52.8 MB public
asset layer despite an unchanged Git tree. The runtime stage declared the build
revision before creating the service account, so a new revision invalidated the
parent of all three filesystem copies. Move the argument and runtime environment
setting after the filesystem steps. Keep the image revision available to the
health check and retain the existing digest verification and deployment gates.

Package identical output twice with distinct revisions, compare root filesystem
layers and check each image's revision and configured health check. A revert
restores the old cache behavior.
