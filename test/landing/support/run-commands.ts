/** Runs the llmify commands of a result against the fixture library, with the built CLI (dist/cli/main.js). */
import { exec, execSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const FIXTURE = join(ROOT, 'test/fixtures/consumer-app');
const CLI = `node ${join(ROOT, 'dist/cli/main.js')}`;
const CLONE = /^git clone \S+\.git \.\.\/\S+$/;
const run = promisify(exec);

/** Builds the CLI, so that the test does not use an old dist/. */
export const buildCli = (): void => {
  execSync('npm run build', { cwd: ROOT, stdio: 'pipe' });
};

/**
 * A new app folder inside a new temp folder (so that a clone in ../ stays inside it):
 * the fixture app, the built library in dist/ui, and docs/ai-rules.md (the "example" of the rules box).
 */
export function makeFixture(): { root: string; app: string } {
  const root = mkdtempSync(join(tmpdir(), 'llmify-flow-'));
  const app = join(root, 'app');
  cpSync(FIXTURE, app, { recursive: true });
  cpSync(join(FIXTURE, 'node_modules/@acme/ui'), join(app, 'dist/ui'), { recursive: true });
  mkdirSync(join(app, 'docs'));
  writeFileSync(join(app, 'docs/ai-rules.md'), '# Rules\n\nUse the theme.\n');
  return { root, app };
}

/** The lines to run from a result: each llmify command (a long one on one line) and the clone of the plugin repository. */
export function runnableLines(groups: any[], llmify: string): string[] {
  return groups
    .flatMap((group) => group.blocks)
    .filter((block) => block.code)
    .flatMap((block) => block.code.replace(/ \\\n\s+/g, ' ').split('\n'))
    .filter((line: string) => line.startsWith(`${llmify} `) || CLONE.test(line));
}

/** The shell command for one line: llmify runs as the built CLI; a clone becomes an empty folder. */
function shellCommand(line: string, llmify: string): string {
  return CLONE.test(line) ? `mkdir -p ${line.split(' ').pop()}` : `${CLI}${line.slice(llmify.length)}`;
}

/** Runs the lines in order in a new fixture. Gives the failures ("line: error"). */
async function runSequence(lines: string[], llmify: string): Promise<string[]> {
  const { root, app } = makeFixture();
  const failures: string[] = [];
  for (const line of lines) {
    try {
      await run(shellCommand(line, llmify), { cwd: app, shell: '/bin/sh' });
    } catch (error: any) {
      failures.push(`${line}\n  ${String(error.stderr || error.message).trim()}`);
    }
  }
  rmSync(root, { recursive: true, force: true });
  return failures;
}

/** Runs each different list of lines one time, some at the same time. Gives all failures and the count of lines run. */
export async function runAll(sequences: string[][], llmify: string): Promise<{ failures: string[]; ran: number }> {
  const unique = [...new Map(sequences.filter((lines) => lines.length).map((lines) => [lines.join('\n'), lines])).values()];
  const failures: string[] = [];
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < unique.length) failures.push(...(await runSequence(unique[next++], llmify)));
  };
  await Promise.all(Array.from({ length: Math.min(availableParallelism(), 8) }, worker));
  return { failures, ran: unique.reduce((sum, lines) => sum + lines.length, 0) };
}
