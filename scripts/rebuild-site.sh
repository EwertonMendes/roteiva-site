#!/usr/bin/env bash
set -euo pipefail
site_image='node:24.15.0-bookworm@sha256:f22d6a1f082c02f292e86929b5b0442ac2e5eaf438a5dea9b1566601c3e05940'
[[ "$(git rev-parse HEAD)" == "$GITHUB_SHA" ]]
test ! -e dist
workspace="$(mktemp -d "$RUNNER_TEMP/roteiva-site-build-XXXXXXXX")"
trap 'rm -rf -- "$workspace"' EXIT
git archive --format=tar "$GITHUB_SHA" > "$workspace/source.tar"
chmod 400 "$workspace/source.tar"
mkdir "$workspace/out"
docker pull "$site_image"
# Only immutable public source input plus an empty output folder. No repository
# checkout, Docker socket, host credentials, or GitHub OIDC env reaches the build.
docker run --rm --pull=never --cap-drop=ALL --security-opt=no-new-privileges --read-only \
  --user "$(id -u):$(id -g)" --pids-limit 512 \
  --tmpfs /tmp:rw,nosuid,nodev,exec,size=2147483648 \
  --mount "type=bind,src=$workspace/source.tar,dst=/source.tar,readonly" \
  --mount "type=bind,src=$workspace/out,dst=/out" \
  --env HOME=/tmp --env COREPACK_HOME=/tmp/corepack --env CI=true \
  "$site_image" sh -euc '
    mkdir /tmp/build; cd /tmp/build; tar --no-same-owner -xf /source.tar
    test "$(node -p process.versions.node)" = 24.15.0
    test "$(corepack pnpm --version)" = 10.28.2
    corepack pnpm install --frozen-lockfile
    corepack pnpm build
    node scripts/verify-build.mjs
    cp -a dist/. /out/
  '
mv -- "$workspace/out" dist
