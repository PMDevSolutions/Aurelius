---
type: regex
pattern: '(?<![\w-])text-primary-foreground(?![\w-])|var\(--color-primary-foreground\)'
target:
  source: file
  path: src/components/NewBadge/NewBadge.tsx
---
The text color is the lockfile's primary-foreground token, not `text-white`.
