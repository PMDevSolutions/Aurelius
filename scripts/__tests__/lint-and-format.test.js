/**
 * Tests for scripts/lint-and-format.sh: what it does when ESLint or Prettier
 * is not installed (issue #156).
 *
 * With --check the script is a gate (CI, /verify-all, the pipeline's quality
 * gate). It used to skip a missing tool, print "All checks passed." and exit 0,
 * so a project that lost ESLint kept a green lint step.
 *
 * Each test builds a throwaway project whose node_modules/.bin holds stand-ins
 * for the tools it should have, and runs the script with a PATH that holds
 * stand-in `pnpm` and `npx` runners and no real linter.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { spawnSync } from "child_process";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), "..", "lint-and-format.sh");

let project;
let runnerBin;
let callLog;

function executable(path, body) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `#!/usr/bin/env bash\n${body}\n`);
  chmodSync(path, 0o755);
}

// A stand-in linter: records its arguments, exits with the code it was given.
function installTool(name, exitCode = 0) {
  executable(
    join(project, "node_modules", ".bin", name),
    `echo "${name} $*" >> "${callLog}"\nexit ${exitCode}`,
  );
}

function run(args = []) {
  const r = spawnSync("bash", [SCRIPT, ...args], {
    cwd: project,
    encoding: "utf8",
    // Only the stand-in runners and the system tools: no global eslint or prettier.
    env: { ...process.env, PATH: `${runnerBin}:/usr/bin:/bin` },
  });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}

const calls = () => {
  try {
    return readFileSync(callLog, "utf8").trim().split("\n").filter(Boolean);
  } catch {
    return [];
  }
};

beforeEach(() => {
  project = realpathSync(mkdtempSync(join(tmpdir(), "aurelius-lint-")));
  runnerBin = join(project, ".runner-bin");
  callLog = join(project, ".calls.log");
  // `pnpm eslint .` and `npx eslint .` both resolve to node_modules/.bin/eslint.
  for (const runner of ["pnpm", "npx"]) {
    executable(join(runnerBin, runner), 'tool="$1"; shift\nexec "./node_modules/.bin/$tool" "$@"');
  }
});
afterEach(() => rmSync(project, { recursive: true, force: true }));

describe("lint-and-format.sh --check, the gate", () => {
  it("passes when both tools are installed and both pass", () => {
    installTool("eslint");
    installTool("prettier");
    const r = run(["--check"]);
    expect(r.code, r.out).toBe(0);
    expect(r.out).toContain("All checks passed.");
    expect(calls()).toEqual(["eslint .", "prettier --check ."]);
  });

  it("fails and names ESLint when only Prettier is installed", () => {
    installTool("prettier");
    const r = run(["--check"]);
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/ESLint is not installed/);
    expect(r.out).toMatch(/pnpm add -D eslint/);
    expect(r.out).not.toContain("All checks passed.");
    // The check that can run still runs, so its findings are not hidden.
    expect(calls()).toEqual(["prettier --check ."]);
  });

  it("fails and names Prettier when only ESLint is installed", () => {
    installTool("eslint");
    const r = run(["--check"]);
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/Prettier is not installed/);
    expect(r.out).toMatch(/pnpm add -D prettier/);
    expect(r.out).not.toContain("All checks passed.");
    expect(calls()).toEqual(["eslint ."]);
  });

  it("fails when neither tool is installed", () => {
    const r = run(["--check"]);
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/Neither ESLint nor Prettier found/);
    expect(r.out).not.toContain("All checks passed.");
  });

  it("still fails on a lint error when both tools are installed", () => {
    installTool("eslint", 1);
    installTool("prettier");
    const r = run(["--check"]);
    expect(r.code).toBe(1);
    expect(r.out).toContain("Issues remain.");
    expect(r.out).not.toContain("All checks passed.");
  });

  it("--allow-missing lets a one-tool project pass, and says what was skipped", () => {
    installTool("prettier");
    for (const args of [
      ["--check", "--allow-missing"],
      ["--allow-missing", "--check"],
    ]) {
      const r = run(args);
      expect(r.code, r.out).toBe(0);
      expect(r.out).toMatch(/ESLint: skipped \(not installed\)/);
      expect(r.out).not.toContain("All checks passed.");
    }
  });

  it("--allow-missing does not excuse a failing tool", () => {
    installTool("prettier", 1);
    const r = run(["--check", "--allow-missing"]);
    expect(r.code).toBe(1);
    expect(r.out).toContain("Issues remain.");
  });
});

describe("lint-and-format.sh without --check, the fixer", () => {
  it("fixes with both tools and reports a clean pass", () => {
    installTool("eslint");
    installTool("prettier");
    const r = run();
    expect(r.code, r.out).toBe(0);
    expect(r.out).toContain("All checks passed.");
    expect(calls()).toEqual(["eslint . --fix", "prettier --write ."]);
  });

  it("keeps going without ESLint, but the summary says it was skipped", () => {
    installTool("prettier");
    const r = run();
    expect(r.code, r.out).toBe(0);
    expect(r.out).toMatch(/ESLint: skipped \(not installed\)/);
    expect(r.out).not.toContain("All checks passed.");
    expect(calls()).toEqual(["prettier --write ."]);
  });

  it("keeps going without Prettier, but the summary says it was skipped", () => {
    installTool("eslint");
    const r = run();
    expect(r.code, r.out).toBe(0);
    expect(r.out).toMatch(/Prettier: skipped \(not installed\)/);
    expect(r.out).not.toContain("All checks passed.");
  });
});

describe("lint-and-format.sh options", () => {
  it("rejects an option it does not know, so a typo cannot turn the gate into the fixer", () => {
    installTool("eslint");
    installTool("prettier");
    const r = run(["--chek"]);
    expect(r.code).toBe(2);
    expect(r.out).toMatch(/Unknown option: --chek/);
    expect(calls()).toEqual([]);
  });

  it("--help prints the usage and runs nothing", () => {
    const r = run(["--help"]);
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/Usage:/);
    expect(r.out).toMatch(/--allow-missing/);
    expect(calls()).toEqual([]);
  });
});
