#!/usr/bin/env bash
set -euo pipefail

echo "=============================================="
echo "Running Master Verification Suite for HireFlow"
echo "=============================================="

echo "Step 1: TypeScript type checking..."
npm run type-check

echo "Step 2: ESLint linting..."
npm run lint

echo "Step 3: Emoji policy audit (AGENTS.md)..."
bash scripts/check-emojis.sh

echo "Step 4: Production build (Next.js)..."
rm -rf .next
npm run build

echo "=============================================="
echo "ALL GATES PASSED SUCCESSFULLY!"
echo "=============================================="
