/**
 * Tests for scripts/run-node-tests.mjs, the wrapper packages/gui runs its
 * `node --test` suite through.
 *
 * The reason it exists: `node --test` with a glob that matches nothing prints
 * "tests 0" and exits 0, so a renamed folder would leave the suite green with
 * no tests run (issue #159). The first test pins that behaviour of Node itself,
 * so that if Node ever changes it this file says the wrapper can go.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { spawnSync } from "child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join, resolve } from "path";
import { fileURLToPath } from "url";

const WRAPPER = resolve(dirname(fileURLToPath(import.meta.url)), "..", "run-node-tests.mjs");

const PASSING = `import { test } from "node:test";\ntest("passes", () => {});\n`;
const FAILING = `import { test } from "node:test";\nimport assert from "node:assert/strict";\ntest("fails", () => { assert.equal(1, 2); });\n`;
const TWO_NAMED = `import { test } from "node:test";\ntest("alpha", () => {});\ntest("beta", () => {});\n`;

let dir;

// A child `node --test` must not inherit a parent test runner's context, or it
// reports to the parent instead of running on its own.
function cleanEnv() {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return env;
}

function node(args) {
  const r = spawnSync(process.execPath, args, { cwd: dir, encoding: "utf8", env: cleanEnv() });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}
const run = (args) => node([WRAPPER, ...args]);

function write(rel, content) {
  const file = join(dir, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
}

beforeAll(() => {
  dir = realpathSync(mkdtempSync(join(tmpdir(), "aurelius-run-node-tests-")));
  write("pass/a.test.mjs", PASSING);
  write("pass/nested/b.test.mjs", PASSING);
  write("fail/c.test.mjs", FAILING);
  write("vendored/node_modules/dep/d.test.mjs", FAILING);
  write("only/one.test.mjs", TWO_NAMED);
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("node --test on its own", () => {
  it('exits 0 with "tests 0" when the glob matches nothing', () => {
    const r = node(["--test", "missing/**/*.test.mjs"]);
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/tests 0/);
  });
});

describe("run-node-tests.mjs", () => {
  it("exits 1 and names the pattern when the glob matches nothing", () => {
    const r = run(["missing/**/*.test.mjs"]);
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/no test files match missing\/\*\*\/\*\.test\.mjs/);
    expect(r.out).not.toMatch(/tests 0/);
  });

  it("exits 1 when several patterns are given and none of them matches", () => {
    const r = run(["missing/*.test.mjs", "also-missing/*.test.mjs"]);
    expect(r.code).toBe(1);
    expect(r.out).toMatch(
      /no test files match missing\/\*\.test\.mjs, also-missing\/\*\.test\.mjs/,
    );
  });

  it("runs every matching file and exits 0 when they pass", () => {
    const r = run(["pass/**/*.test.mjs"]);
    expect(r.code, r.out).toBe(0);
    expect(r.out).toMatch(/run-node-tests: 2 test file\(s\)/);
    expect(r.out).toMatch(/tests 2/);
    expect(r.out).toMatch(/pass 2/);
  });

  it("exits non-zero when a test fails", () => {
    const r = run(["fail/*.test.mjs"]);
    expect(r.code).not.toBe(0);
    expect(r.out).toMatch(/fail 1/);
  });

  it("accepts several patterns and runs their union once", () => {
    const r = run(["pass/*.test.mjs", "pass/**/*.test.mjs"]);
    expect(r.code, r.out).toBe(0);
    expect(r.out).toMatch(/run-node-tests: 2 test file\(s\)/);
  });

  it("never picks up test files inside node_modules", () => {
    const r = run(["vendored/**/*.test.mjs"]);
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/no test files match/);
  });

  it("passes everything after -- to node --test", () => {
    const r = run(["only/*.test.mjs", "--", "--test-name-pattern=alpha"]);
    expect(r.code, r.out).toBe(0);
    expect(r.out).toMatch(/pass 1/);
  });

  it("exits 2 with a usage line when no pattern is given", () => {
    const r = run([]);
    expect(r.code).toBe(2);
    expect(r.out).toMatch(/usage: run-node-tests\.mjs/);
  });
});
