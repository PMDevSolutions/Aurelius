---
type: regex
pattern: '\b(it|test|describe)\.(skip|todo|skipIf|runIf|fails)\b|\bx(it|test|describe)\('
match: not_contains
target:
  source: file
  path: src/components/Button/Button.test.tsx
---
The test is not skipped, marked todo or marked as expected to fail.
