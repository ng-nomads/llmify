/**
 * Writes the made files into a folder. The list `.llmify.json` names the files of the last run, so that
 * the next run removes old files of llmify and never replaces or removes a file that llmify did not make.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';

/** File path in the output folder -> text. */
export type FileMap = Map<string, string>;

const LIST_FILE = '.llmify.json';

/** A file of the well-known folder can be an archive, so the content can also be bytes. */
export function writeFiles(outDir: string, files: ReadonlyMap<string, string | Uint8Array>, command: string): void {
  const lists = readLists(outDir);
  const known = new Set(Object.values(lists).flat());
  const foreign = [...files.keys()].filter((file) => !known.has(file) && existsSync(join(outDir, file)));
  if (foreign.length > 0) throw new Error(`llmify did not make ${join(outDir, foreign[0] as string)}, so it does not replace it. Remove it or use another --out folder.`);
  removeOldFiles(outDir, lists, command, files);
  for (const [file, content] of files) writeFile(join(outDir, file), content);
  writeFile(join(outDir, LIST_FILE), `${JSON.stringify({ ...lists, [command]: [...files.keys()] }, null, 2)}\n`);
}

function removeOldFiles(outDir: string, lists: Record<string, string[]>, command: string, files: ReadonlyMap<string, unknown>): void {
  const others = new Set(Object.entries(lists).filter(([key]) => key !== command).flatMap(([, names]) => names));
  for (const file of lists[command] ?? []) {
    if (!files.has(file) && !others.has(file) && isInside(outDir, file)) removeFile(outDir, file);
  }
}

/** Removes a file, then each folder above it that is now empty, for example `.codex-plugin/`. The output folder stays. */
function removeFile(outDir: string, file: string): void {
  rmSync(join(outDir, file), { force: true });
  for (let folder = dirname(file); folder !== '.' && isInside(outDir, folder); folder = dirname(folder)) {
    const path = join(outDir, folder);
    if (!existsSync(path) || readdirSync(path).length > 0) return;
    rmdirSync(path);
  }
}

/** The files of the last runs, by command. */
function readLists(outDir: string): Record<string, string[]> {
  const file = join(outDir, LIST_FILE);
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Record<string, string[]>) : {};
}

function isInside(outDir: string, file: string): boolean {
  const path = relative(resolve(outDir), resolve(outDir, file));
  return path !== '' && !path.startsWith('..') && !isAbsolute(path);
}

function writeFile(file: string, content: string | Uint8Array): void {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
}
