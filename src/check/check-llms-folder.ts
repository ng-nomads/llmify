/** Checks a folder with an llms.txt: the text, and that each local link has its file. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkLlmsText, readLinks, type Finding } from './check-llms-text.js';

export function checkLlmsFolder(folder: string): Finding[] {
  const file = join(folder, 'llms.txt');
  if (!existsSync(file)) return [{ level: 'error', message: `No llms.txt in ${folder}.` }];
  const text = readFileSync(file, 'utf8');
  const missing = readLinks(text).filter((link) => !/^([a-z]+:|\/)/i.test(link.url) && !existsSync(join(folder, link.url.split('#')[0] as string)));
  return [...checkLlmsText(text), ...missing.map((link): Finding => ({ level: 'error', message: `The link ${link.url} has no file.` }))];
}
