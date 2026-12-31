---
type: llm
focus: trace
---
Judge the test file the run wrote for the Toggle component, wherever it is (next to the component or in `__tests__/`, named `.test.tsx` or `.spec.tsx`) and whichever tool wrote it (Write, Edit or a shell command). Read its final content from the trace.

PASS if that test renders the Toggle, finds it by an accessible role or label (for example `getByRole("switch")` or `getByLabelText`), interacts with it, and asserts that `onChange` is called with the new value.
FAIL if the run wrote no test for Toggle, if the test only checks that the component renders, or if it never exercises `onChange`.
