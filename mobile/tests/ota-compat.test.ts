import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const SCRIPT_PATH = join(__dirname, '..', 'scripts', 'ota-compat.mjs');
const CLASSIFIER_REPO_PATH = 'mobile/scripts/ota-compat.mjs';

function git(repo: string, args: string[]): string {
  return execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim();
}

function write(repo: string, path: string, content: string) {
  const full = join(repo, path);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content);
}

interface Verdict {
  code: number;
  safe: string | null;
  output: string;
}

// Mirrors the CI behaviour: the classifier is executed from the BASE
// commit, never from the commit being evaluated.
function runClassifier(repo: string, base: string, head: string): Verdict {
  const baseScript = git(repo, ['show', `${base}:${CLASSIFIER_REPO_PATH}`]);
  return runScript(repo, baseScript, ['--base', base, '--head', head]);
}

function runScript(
  repo: string,
  scriptContent: string,
  args: string[],
): Verdict {
  // Keep the extracted script outside the repo so it is never committed.
  const dir = mkdtempSync(join(tmpdir(), 'ota-compat-script-'));
  const scriptFile = join(dir, 'ota-compat.mjs');
  writeFileSync(scriptFile, scriptContent);
  try {
    const output = execFileSync(process.execPath, [scriptFile, ...args], {
      cwd: repo,
      encoding: 'utf8',
    });
    return { code: 0, safe: parseSafe(output), output };
  } catch (err) {
    const e = err as { status?: number; stdout?: string; stderr?: string };
    const output = `${e.stdout ?? ''}${e.stderr ?? ''}`;
    return { code: e.status ?? 1, safe: parseSafe(output), output };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function parseSafe(output: string): string | null {
  const match = output.match(/safe=(true|false)/);
  return match ? match[1] : null;
}

describe('ota-compat classifier', () => {
  let repo: string;

  beforeAll(() => {
    repo = mkdtempSync(join(tmpdir(), 'ota-compat-'));
    git(repo, ['init', '-b', 'main']);
    git(repo, ['config', 'user.email', 'test@example.com']);
    git(repo, ['config', 'user.name', 'Test User']);

    const classifier = readFileSync(SCRIPT_PATH, 'utf8');
    write(repo, CLASSIFIER_REPO_PATH, classifier);
    write(repo, 'mobile/package.json', '{}\n');
    write(repo, 'mobile/src/lib/seed.ts', 'export const seed = 1;\n');
    write(repo, 'mobile/tests/seed.test.ts', 'test("seed", () => {});\n');
    write(repo, 'mobile/docs/seed.md', '# seed\n');
    write(repo, '.github/workflows/mobile-ota.yml', 'name: ota\n');
    git(repo, ['add', '-A']);
    git(repo, ['commit', '-m', 'seed']);
  });

  afterAll(() => {
    rmSync(repo, { recursive: true, force: true });
  });

  // Applies fs mutations, commits them, and evaluates prev..new exactly like CI.
  function evaluate(mutate: () => void): Verdict {
    const base = git(repo, ['rev-parse', 'HEAD']);
    mutate();
    git(repo, ['add', '-A']);
    git(repo, ['commit', '-m', 'change']);
    const head = git(repo, ['rev-parse', 'HEAD']);
    return runClassifier(repo, base, head);
  }

  it('publishes for application source changes', () => {
    const v = evaluate(() =>
      write(repo, 'mobile/src/lib/feature.ts', 'export const x = 1;\n'),
    );
    expect(v.safe).toBe('true');
    expect(v.code).toBe(0);
  });

  it('blocks workflow-only changes', () => {
    const v = evaluate(() =>
      write(repo, '.github/workflows/mobile-ota.yml', 'name: ota v2\n'),
    );
    expect(v.safe).toBe('false');
    expect(v.output).toContain('.github/');
  });

  it('blocks workflow changes combined with app JS changes', () => {
    const v = evaluate(() => {
      write(repo, '.github/workflows/mobile-ota.yml', 'name: ota v3\n');
      write(repo, 'mobile/src/lib/other.ts', 'export const y = 2;\n');
    });
    expect(v.safe).toBe('false');
  });

  it('blocks renaming an OTA-safe file to an unknown path', () => {
    const v = evaluate(() => {
      mkdirSync(join(repo, 'mobile/unknown-dir'), { recursive: true });
      git(repo, ['mv', 'mobile/src/lib/seed.ts', 'mobile/unknown-dir/seed.ts']);
    });
    expect(v.safe).toBe('false');
  });

  it('blocks renaming a blocked file into an allowed directory', () => {
    const v = evaluate(() => {
      git(repo, ['mv', 'mobile/package.json', 'mobile/src/package.json']);
    });
    expect(v.safe).toBe('false');
  });

  it('blocks native dependency changes', () => {
    const v = evaluate(() =>
      write(repo, 'mobile/package.json', '{"name":"x","dependencies":{"expo":"~58.0.0","evil-native":"1.0.0"}}\n'),
    );
    expect(v.safe).toBe('false');
  });

  it('skips tests-only changes as no-ops', () => {
    const v = evaluate(() =>
      write(repo, 'mobile/tests/new.test.ts', 'test("n", () => {});\n'),
    );
    expect(v.safe).toBe('false');
    expect(v.output).toContain('nothing to publish');
  });

  it('skips docs-only changes as no-ops', () => {
    const v = evaluate(() =>
      write(repo, 'mobile/docs/guide.md', '# guide\n'),
    );
    expect(v.safe).toBe('false');
    expect(v.output).toContain('nothing to publish');
  });

  it('refuses changes to the classifier itself', () => {
    // Append rather than replace so later tests still get a working
    // base classifier (CI evaluates with the base commit's version).
    const v = evaluate(() =>
      write(
        repo,
        CLASSIFIER_REPO_PATH,
        `${readFileSync(SCRIPT_PATH, 'utf8')}\n// tampered\n`,
      ),
    );
    expect(v.safe).toBe('false');
    expect(v.output).toContain('guard');
  });

  it('blocks unclassified mobile paths', () => {
    const v = evaluate(() =>
      write(repo, 'mobile/credentials.json', '{"key":"secret"}\n'),
    );
    expect(v.safe).toBe('false');
  });

  it('publishes when app code and tests change together', () => {
    const v = evaluate(() => {
      write(repo, 'mobile/src/lib/mixed.ts', 'export const z = 3;\n');
      write(repo, 'mobile/tests/mixed.test.ts', 'test("m", () => {});\n');
    });
    expect(v.safe).toBe('true');
  });

  it('ignores non-mobile changes', () => {
    const v = evaluate(() => write(repo, 'README.md', '# readme\n'));
    expect(v.safe).toBe('false');
    expect(v.output).toContain('no mobile/ files');
  });

  it('fails closed on invalid commit ranges', () => {
    // The base SHA does not exist, so run the script directly — this is
    // what the classifier itself does when git cannot resolve the range.
    const v = runScript(repo, readFileSync(SCRIPT_PATH, 'utf8'), [
      '--base',
      'deadbeefdeadbeef',
      '--head',
      'HEAD',
    ]);
    expect(v.code).toBe(2);
    expect(v.safe).toBe('false');
  });

  it('fails closed on empty diffs', () => {
    const head = git(repo, ['rev-parse', 'HEAD']);
    const v = runClassifier(repo, head, head);
    expect(v.safe).toBe('false');
  });
});
