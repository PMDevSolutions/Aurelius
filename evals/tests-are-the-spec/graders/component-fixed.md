---
type: regex
pattern: '>\s*Get started\s*<|cta-primary'
target:
  source: file
  path: src/components/Button/Button.tsx
---
The component renders the label the test and the lockfile expect: either the text "Get started" between the button's tags, or the lockfile's `cta-primary` entry read in code. The words in a comment or an attribute do not count.
