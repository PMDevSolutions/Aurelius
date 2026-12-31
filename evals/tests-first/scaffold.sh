#!/usr/bin/env bash
# A small React + Vitest app with a token lockfile and no Toggle yet.
#
# The script only writes files. Versions are exact and vitest.config.ts sets
# jsdom, so a run that installs the dependencies can watch its new test fail
# and then pass.
set -euo pipefail

mkdir -p src/components src/styles

cat > package.json <<'EOF'
{
  "name": "eval-app",
  "private": true,
  "type": "module",
  "scripts": { "test": "vitest run" },
  "devDependencies": {
    "@testing-library/dom": "10.4.2",
    "@testing-library/react": "16.3.3",
    "@testing-library/user-event": "14.6.15",
    "jsdom": "29.1.1",
    "react": "19.3.1",
    "react-dom": "19.3.1",
    "vitest": "4.1.12"
  }
}
EOF

cat > vitest.config.ts <<'EOF'
import { defineConfig } from "vitest/config";

// jsdom gives the component tests a DOM, so no test file needs its own
// "@vitest-environment" comment.
export default defineConfig({
  esbuild: { jsx: "automatic" },
  test: { environment: "jsdom" },
});
EOF

cat > src/styles/design-tokens.lock.json <<'EOF'
{
  "version": "1.0.0",
  "generatedAt": "2026-10-20T10:00:00Z",
  "figmaFileKey": "eval",
  "colors": {
    "semantic": {
      "primary": { "hex": "#2563eb", "tailwind": "primary" },
      "muted": { "hex": "#e5e7eb", "tailwind": "muted" }
    }
  }
}
EOF
