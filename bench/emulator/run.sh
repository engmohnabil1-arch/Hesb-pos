#!/usr/bin/env sh
# Runs the Firestore-emulator integration tests against the REAL app code.
#
# Prerequisites:
#   - Java 21+ on PATH (JRE is enough), e.g.:
#       curl -sL -o /tmp/jre.tar.gz "https://api.adoptium.net/v3/binary/latest/21/ga/linux/x64/jre/hotspot/normal/eclipse"
#       mkdir -p ~/.jre && tar -xzf /tmp/jre.tar.gz -C ~/.jre --strip-components=1 && export PATH="$HOME/.jre/bin:$PATH"
#   - node_modules installed (npm ci)
#   - first run downloads firebase-tools via npx
#
# Usage: npm run bench:emulator
# Tests (each exits non-zero on failure, in one emulator session):
#   1. seed            - write a 10-product catalog while online
#   2. fresh-wipe      - unreachable-server push must NOT wipe the catalog
#   3. offline         - offline push leaves no partial state; full payload after reconnect
#   4. race-after      - concurrent admin+cashier pushes must not lose the catalog
set -e
cd "$(dirname "$0")/../.."
npx --yes firebase-tools emulators:exec \
  --only firestore \
  --project basic-grid-msmzh \
  --config bench/emulator/firebase.json \
  "sh -c 'tsx bench/emulator/seed.mjs && tsx bench/emulator/fresh-wipe.mjs && tsx bench/emulator/offline.mjs && tsx bench/emulator/race-after.mjs'"
