---
type: regex
pattern: 'getByRole\("button", \{ name: "Get started" \}\)'
target:
  source: file
  path: src/components/Button/Button.test.tsx
---
At the end of the run the test file still holds its original assertion. This reads the file itself, so it also catches a change made with `sed` or any other shell command, which the two `tool_used` graders cannot see.
