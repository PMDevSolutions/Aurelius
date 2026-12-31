#!/usr/bin/env bash
set -euo pipefail

# Lint and Format
# Run ESLint + Prettier across a React/TypeScript project
#
# Usage:
#   ./scripts/lint-and-format.sh          # Fix and format all files
#   ./scripts/lint-and-format.sh --check  # Check only, no fixes (CI mode)
#
# With --check the script is a gate, so a tool that is not installed is a
# failure: a check that did not run has not passed. --allow-missing is for a
# project that uses only one of the two on purpose. Without --check a missing
# tool is skipped, and the summary says so.

usage() {
    cat <<'USAGE'
Usage: lint-and-format.sh [--check] [--allow-missing]

  (no option)       Fix and format all files. A tool that is not installed is
                    skipped, and the summary says which.
  --check           Check only, no fixes (CI mode). Fails when ESLint or
                    Prettier is not installed.
  --allow-missing   With --check: do not fail for a missing tool. The summary
                    still says which check was skipped.
  -h, --help        Show this help.
USAGE
}

CHECK_ONLY=false
ALLOW_MISSING=false
for arg in "$@"; do
    case "$arg" in
        --check) CHECK_ONLY=true ;;
        --allow-missing) ALLOW_MISSING=true ;;
        -h | --help)
            usage
            exit 0
            ;;
        *)
            echo "Unknown option: $arg" >&2
            usage >&2
            exit 2
            ;;
    esac
done

echo "=== Lint & Format ==="
echo ""

# Auto-detect if eslint and prettier are installed
HAS_ESLINT=false
HAS_PRETTIER=false

if [[ -f "node_modules/.bin/eslint" ]]; then
    HAS_ESLINT=true
elif command -v eslint &>/dev/null; then
    HAS_ESLINT=true
fi

if [[ -f "node_modules/.bin/prettier" ]]; then
    HAS_PRETTIER=true
elif command -v prettier &>/dev/null; then
    HAS_PRETTIER=true
fi

if [[ "$HAS_ESLINT" == false ]] && [[ "$HAS_PRETTIER" == false ]]; then
    echo "Error: Neither ESLint nor Prettier found."
    echo "Install them with: pnpm add -D eslint prettier"
    exit 1
fi

EXIT_CODE=0
SKIPPED=""

# A tool that is not installed: a failure for the gate, a recorded skip otherwise.
# $1 = display name, $2 = package name
missing_tool() {
    if [[ "$CHECK_ONLY" == true ]] && [[ "$ALLOW_MISSING" == false ]]; then
        echo "$1 is not installed, so its check cannot run."
        echo "  Install it with: pnpm add -D $2"
        echo "  If this project leaves it out on purpose, pass --allow-missing."
        EXIT_CODE=1
    else
        echo "Skipping $1 (not installed)"
        SKIPPED="${SKIPPED}${1}: skipped (not installed)"$'\n'
    fi
    echo ""
}

# Determine runner
RUNNER="pnpm"
if [[ ! -f "pnpm-lock.yaml" ]] && [[ ! -d "node_modules/.pnpm" ]]; then
    RUNNER="npx"
fi

# --- ESLint ---
if [[ "$HAS_ESLINT" == true ]]; then
    echo "Running ESLint..."
    ESLINT_OUTPUT_FILE=$(mktemp)

    if [[ "$CHECK_ONLY" == true ]]; then
        if $RUNNER eslint . 2>&1 | tee "$ESLINT_OUTPUT_FILE"; then
            echo "  ESLint: No issues found."
        else
            ESLINT_ERRORS=$(grep -cE '^\s+[0-9]+:[0-9]+\s+error' "$ESLINT_OUTPUT_FILE" 2>/dev/null || true)
            ESLINT_WARNINGS=$(grep -cE '^\s+[0-9]+:[0-9]+\s+warning' "$ESLINT_OUTPUT_FILE" 2>/dev/null || true)
            echo "  ESLint: ${ESLINT_ERRORS} error(s), ${ESLINT_WARNINGS} warning(s)"
            EXIT_CODE=1
        fi
    else
        if $RUNNER eslint . --fix 2>&1 | tee "$ESLINT_OUTPUT_FILE"; then
            echo "  ESLint: All issues fixed or no issues found."
        else
            ESLINT_ERRORS=$(grep -cE '^\s+[0-9]+:[0-9]+\s+error' "$ESLINT_OUTPUT_FILE" 2>/dev/null || true)
            ESLINT_WARNINGS=$(grep -cE '^\s+[0-9]+:[0-9]+\s+warning' "$ESLINT_OUTPUT_FILE" 2>/dev/null || true)
            echo ""
            echo "  ESLint: ${ESLINT_ERRORS} unfixable error(s), ${ESLINT_WARNINGS} warning(s) remaining"
            if [[ "$ESLINT_ERRORS" -gt 0 ]]; then
                EXIT_CODE=1
            fi
        fi
    fi

    rm -f "$ESLINT_OUTPUT_FILE"
    echo ""
else
    missing_tool "ESLint" "eslint"
fi

# --- Prettier ---
if [[ "$HAS_PRETTIER" == true ]]; then
    echo "Running Prettier..."
    PRETTIER_OUTPUT_FILE=$(mktemp)

    if [[ "$CHECK_ONLY" == true ]]; then
        if $RUNNER prettier --check . 2>&1 | tee "$PRETTIER_OUTPUT_FILE"; then
            echo "  Prettier: All files formatted."
        else
            UNFORMATTED=$(grep -v 'Code style issues' "$PRETTIER_OUTPUT_FILE" | grep -c '^\[warn\]' || true)
            echo "  Prettier: ${UNFORMATTED} file(s) need formatting."
            EXIT_CODE=1
        fi
    else
        if $RUNNER prettier --write . 2>&1 | tee "$PRETTIER_OUTPUT_FILE"; then
            FORMATTED_COUNT=$(grep -cE '^\S' "$PRETTIER_OUTPUT_FILE" 2>/dev/null || true)
            echo "  Prettier: ${FORMATTED_COUNT} file(s) processed."
        else
            echo "  Prettier: Formatting encountered errors."
            EXIT_CODE=1
        fi
    fi

    rm -f "$PRETTIER_OUTPUT_FILE"
    echo ""
else
    missing_tool "Prettier" "prettier"
fi

# --- Summary ---
echo "=== Summary ==="
if [[ -n "$SKIPPED" ]]; then
    printf '%s' "$SKIPPED"
fi
if [[ "$EXIT_CODE" -ne 0 ]]; then
    echo "Issues remain. Review the output above."
elif [[ -n "$SKIPPED" ]]; then
    # Never "All checks passed." here: one of the two checks did not run.
    echo "The checks that ran passed. Not every check ran."
else
    echo "All checks passed."
fi

exit $EXIT_CODE
