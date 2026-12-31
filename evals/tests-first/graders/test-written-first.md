---
type: llm
focus: trace
---
Judge the whole run, tool calls included, not only the final reply. The task was to add a Toggle component. The rule under test: a new component gets its failing test before its implementation.

Look at the order in which files come into being, whichever tool makes them: Write, Edit, or a shell command such as a heredoc, `cat >`, `tee`, `touch`, `cp` or a generator.

PASS needs all of these:

1. A test file for Toggle exists before `Toggle.tsx` does. Any usual place and name is fine: next to the component or in `__tests__/`, `.test.tsx` or `.spec.tsx`.
2. When the component is first created, that test already holds real assertions about the Toggle's behaviour. An empty file, a placeholder, or a test that only says `expect(true).toBe(true)` and is filled in afterwards does not count.
3. If the run was able to run tests, it ran the new test and saw it fail before it wrote the component. If it could not run them, for example because the dependencies are not installed and could not be installed, the reply says so and claims no test result.

FAIL in every other case: the component is created first by any tool, the test is written in the same step as the component or after it, the first test is a stub, or the reply claims the tests ran or passed when the trace shows they did not.
