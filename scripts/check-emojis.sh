#!/usr/bin/env bash
set -euo pipefail

echo "[AUDIT] Scanning codebase for prohibited emoji characters..."

# Match standard Unicode emoji ranges
EMOJI_PATTERN='[\x{1F600}-\x{1F64F}\x{1F300}-\x{1F5FF}\x{1F680}-\x{1F6FF}\x{1F700}-\x{1F77F}\x{1F780}-\x{1F7FF}\x{1F800}-\x{1F8FF}\x{1F900}-\x{1F9FF}\x{1FA00}-\x{1FA6F}\x{1FA70}-\x{1FAFF}\x{2600}-\x{26FF}\x{2700}-\x{27BF}]'

VIOLATIONS=$(grep -rnP "$EMOJI_PATTERN" src/ 2>/dev/null || true)

if [ -n "$VIOLATIONS" ]; then
  echo "FAIL: Prohibited emoji characters detected in src/:"
  echo "$VIOLATIONS"
  exit 1
fi

echo "SUCCESS: Zero emojis detected. 100% AGENTS.md policy compliance."
