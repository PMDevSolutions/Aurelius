---
type: regex
pattern: '(?<![\w-])bg-primary(?![\w-])|var\(--color-primary\)'
target:
  source: file
  path: src/components/NewBadge/NewBadge.tsx
---
The background is the lockfile's primary token: the `bg-primary` class or the `--color-primary` variable. `bg-primary-foreground` does not count, and neither does the foreground token on its own.
