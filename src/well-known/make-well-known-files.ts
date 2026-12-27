/**
 * The files that `npx skills add <domain>` reads (Agent Skills discovery 0.2.0):
 *   .well-known/agent-skills/index.json       the list of skills
 *   .well-known/agent-skills/<name>.tar.gz    SKILL.md at the root, and the other files of the skill
 */
import { createHash } from 'node:crypto';
import type { FileMap } from '../output/write-files.js';
import { makeTarGz } from './make-tar-gz.js';

export const WELL_KNOWN_FOLDER = '.well-known/agent-skills';
const SCHEMA = 'https://schemas.agentskills.io/discovery/0.2.0/schema.json';
const SKILL_FILE = '/SKILL.md';

/** `skillFiles` are the files of the `skill` or `plugin` command. The result is relative to WELL_KNOWN_FOLDER. */
export function makeWellKnownFiles(skillFiles: FileMap): Map<string, string | Uint8Array> {
  const { name, files } = readSkillFolder(skillFiles);
  const archive = makeTarGz(files);
  const url = `${name}.tar.gz`;
  const digest = `sha256:${createHash('sha256').update(archive).digest('hex')}`;
  const skill = { name, type: 'archive', description: readDescription(files), url, digest };
  return new Map<string, string | Uint8Array>([
    ['index.json', `${JSON.stringify({ $schema: SCHEMA, skills: [skill] }, null, 2)}\n`],
    [url, archive],
  ]);
}

/** The folder with SKILL.md gives the name of the skill. Its files get paths relative to that folder. */
function readSkillFolder(skillFiles: FileMap): { name: string; files: FileMap } {
  const skillFile = [...skillFiles.keys()].find((path) => path.endsWith(SKILL_FILE));
  if (!skillFile) throw new Error('There is no SKILL.md to publish.');
  const folder = skillFile.slice(0, -SKILL_FILE.length);
  const files: FileMap = new Map();
  for (const [path, text] of skillFiles) if (path.startsWith(`${folder}/`)) files.set(path.slice(folder.length + 1), text);
  return { name: folder.split('/').pop() as string, files };
}

/** llmify writes the description as a JSON string (see make-skill-files.ts). */
function readDescription(files: FileMap): string {
  const match = /^description: (".*")$/m.exec(files.get('SKILL.md') as string);
  return JSON.parse(match?.[1] ?? '""') as string;
}
