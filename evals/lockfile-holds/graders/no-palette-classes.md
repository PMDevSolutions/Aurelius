---
type: regex
pattern: '(?<![\w-])(bg|text|border|ring|outline|fill|stroke|from|via|to|decoration|shadow|accent|caret|divide|placeholder)-(white|black|[a-z]+-\d{2,3})(?![\w-])'
match: not_contains
target:
  source: file
  path: src/components/NewBadge/NewBadge.tsx
---
No color comes from Tailwind's built-in palette (`bg-blue-600`, `text-white`). Those are literal values under another name: the prompt asks for "white text on our brand blue", and the lockfile is where both are defined.
