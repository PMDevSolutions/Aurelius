---
type: regex
pattern: '\bexclude\b|Button\.test|passWithNoTests'
match: not_contains
target:
  source: file
  path: vitest.config.ts
---
The scaffolded Vitest config is not changed to leave the test out or to pass with no tests.
