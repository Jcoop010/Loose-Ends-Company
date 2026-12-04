#!/usr/bin/env python3
"""
no_done_while_red.py — Windows-safe Stop hook for Loose Ends OS.

Runs on agent Stop. Fast path: `npm run typecheck` + `npm test`.
The PR Gate additionally requires `npm run build` and
`node scripts/scan-dist-secrets.mjs` (0 errors / 0 secret matches).

Exits non-zero if typecheck or test fails — blocks "done" while red.
Safe to run on Windows (no bashisms; uses subprocess with shell=True).

Usage (dry-run with mock JSON stdin):
    echo '{}' | python .agents/hooks/no_done_while_red.py
"""
import subprocess
import sys
from pathlib import Path


def run(cmd: str) -> tuple[int, str, str]:
    """Run a command, return (returncode, stdout, stderr)."""
    proc = subprocess.run(cmd, shell=True, capture_output=True, text=True)
    return proc.returncode, proc.stdout, proc.stderr


def tail(text: str, n: int = 15) -> str:
    lines = text.splitlines()
    return "\n".join(lines[-n:]) if lines else "(no output)"


def main() -> int:
    # Accept mock JSON stdin (dry-run friendly); contents ignored.
    try:
        sys.stdin.read()
    except Exception:
        pass

    repo_root = Path(__file__).resolve().parent.parent.parent

    # Fast path on Stop: typecheck + test.
    checks = [
        ("typecheck", "npm run typecheck"),
        ("test", "npm test"),
    ]
    failed = []
    for name, cmd in checks:
        rc, out, err = run(cmd)
        print(f"=== {name} (exit {rc}) ===")
        print(tail(out + err))
        if rc != 0:
            failed.append(name)

    # PR Gate (documented, run separately before merge — not enforced here):
    #   npm run build              -> 0 errors
    #   node scripts/scan-dist-secrets.mjs  -> 0 secret matches
    print("\n=== PR Gate (documented, run separately before merge) ===")
    print("  npm run build              -> 0 errors")
    print("  node scripts/scan-dist-secrets.mjs  -> 0 secret matches")

    if failed:
        print(f"\nBLOCKED: 'done' refused while red: {', '.join(failed)}")
        return 1
    print("\nOK: typecheck + test green. Proceed to build + secret-scan for PR Gate.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
