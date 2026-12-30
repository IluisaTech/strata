#!/bin/sh
# Every check, then one tarball in release/ with its SHA-256. Run from the repository root.
set -eu
export npm_config_cache="$PWD/.cache/npm"
version=$(node -p "require('./packages/strata/package.json').version")
if [ -n "${ILUISA_TAG:-}" ] && [ "$ILUISA_TAG" != "strata-v$version" ]; then
  echo "tag $ILUISA_TAG does not match package version $version" >&2
  exit 1
fi
npm ci --no-audit --no-fund
# The build comes first: the tarball test and the site read dist/.
npm run build
npm run typecheck
npm test
npm run typecheck -w @iluisa/strata-site
npm test -w @iluisa/strata-site
npm run lint
npm run build -w @iluisa/strata-site
rm -rf release
mkdir -p release
npm pack -w @iluisa/strata --ignore-scripts --pack-destination "$PWD/release"
(cd release && sha256sum ./*.tgz > SHA256SUMS && cat SHA256SUMS)
