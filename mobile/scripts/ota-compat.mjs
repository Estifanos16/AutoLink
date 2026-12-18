#!/usr/bin/env node
/**
 * OTA compatibility check for AutoLink.
 *
 * Decides whether a push to `main` is safe to publish as an EAS Update
 * (OTA) or requires a new native Android build.
 *
 * Usage (from the repository root):
 *   node mobile/scripts/ota-compat.mjs --base <sha-or-ref> --head <sha-or-ref>
 *
 * Writes `safe=true|false` and `reason=<text>` to $GITHUB_OUTPUT when running
 * in GitHub Actions, prints a human-readable verdict to stdout, and exits:
 *   0 = OTA-safe
 *   1 = NOT OTA-safe (native/config/unknown change, or nothing to publish)
 *   2 = check could not be performed (fail-safe: treat as NOT OTA-safe)
 *
 * Fail-safe design: classification is allowlist-based. Anything under
 * mobile/ that is not a known OTA-safe path is treated as requiring a new
 * build. Git errors, missing arguments, and empty diffs all block publishing.
 */

import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

const MOBILE_PREFIX = 'mobile/';

// Paths whose changes ship inside the JS bundle or bundled assets and are
// safe to publish as an EAS Update without a new native build.
const PUBLISHABLE_PATTERNS = [
  /^mobile\/app\//, // Expo Router routes and screens
  /^mobile\/src\//, // components, features, lib
  /^mobile\/assets\//, // bundled images and icons
];

// Paths that have no effect on the shipped bundle. Changes limited to these
// do not justify an OTA publication on their own.
const NOOP_PATTERNS = [
  /^mobile\/tests\//,
  /^mobile\/docs\//,
  /^mobile\/\.claude\//,
  /^mobile\/AGENTS\.md$/,
  /^mobile\/LICENSE$/,
  /^mobile\/README(\..*)?$/,
  /^mobile\/\.gitignore$/,
  /^mobile\/\.env\.example$/,
  /^mobile\/tsconfig\.json$/,
  /^mobile\/eslint\.config\.js$/,
];

// The guard itself (and any future automation scripts) must never be
// weakened by the commit it is evaluating. Changes here always block OTA.
const GUARDED_PATTERNS = [/^mobile\/scripts\//];

// CI/CD definitions must never ride along with an OTA publish — a modified
// workflow could weaken the guard or publish unintended updates.
const CI_PATTERNS = [/^\.github\//];

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--base') args.base = argv[++i];
    else if (argv[i] === '--head') args.head = argv[++i];
  }
  return args;
}

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim();
}

function classify(file) {
  if (PUBLISHABLE_PATTERNS.some((re) => re.test(file))) return 'publishable';
  if (NOOP_PATTERNS.some((re) => re.test(file))) return 'noop';
  return 'blocked';
}

function emit(safe, reason, code) {
  const line = `safe=${safe}\nreason=${reason.replace(/\n/g, ' ')}`;
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `${line}\n`);
  }
  console.log(`[ota-compat] safe=${safe} reason=${reason}`);
  process.exit(code);
}

function main() {
  const { base, head } = parseArgs(process.argv.slice(2));
  if (!base || !head) {
    emit('false', 'missing --base/--head arguments', 2);
  }

  let changedFiles;
  try {
    // --no-renames: a rename is reported as delete + add so BOTH the old
    // and new paths are classified independently.
    const out = git(['diff', '--name-only', '--no-renames', `${base}...${head}`]);
    changedFiles = out ? out.split('\n').filter(Boolean) : [];
  } catch (err) {
    emit('false', `git diff failed: ${err.message}`, 2);
  }

  const ciHits = changedFiles.filter((f) =>
    CI_PATTERNS.some((re) => re.test(f)),
  );
  if (ciHits.length > 0) {
    emit(
      'false',
      `CI/workflow files changed (${ciHits.join(', ')}); refusing to combine workflow changes with an OTA publish`,
      1,
    );
  }

  const mobileChanges = changedFiles.filter((f) => f.startsWith(MOBILE_PREFIX));
  if (mobileChanges.length === 0) {
    emit('false', 'no mobile/ files changed; nothing to publish', 1);
  }

  const guardedHits = mobileChanges.filter((f) =>
    GUARDED_PATTERNS.some((re) => re.test(f)),
  );
  if (guardedHits.length > 0) {
    emit(
      'false',
      `OTA guard/tooling changed (${guardedHits.join(', ')}); refusing to self-evaluate — publish manually after review`,
      1,
    );
  }

  const blocked = mobileChanges.filter((f) => classify(f) === 'blocked');
  if (blocked.length > 0) {
    const shown = blocked.slice(0, 10).join(', ');
    const more = blocked.length > 10 ? ` (+${blocked.length - 10} more)` : '';
    emit(
      'false',
      `native/config/unclassified files changed (${shown}${more}); a new Android build is required`,
      1,
    );
  }

  const publishableCount = mobileChanges.filter(
    (f) => classify(f) === 'publishable',
  ).length;
  if (publishableCount === 0) {
    emit(
      'false',
      'only tests/docs/tooling files changed; nothing to publish',
      1,
    );
  }

  emit(
    'true',
    `OTA-safe: ${publishableCount} publishable file(s) changed`,
    0,
  );
}

main();
