/** The command `check`: prints the findings. An error gives exit code 1. */
import { checkLlmsFolder } from '../check/check-llms-folder.js';
import type { Finding } from '../check/check-llms-text.js';
import { checkSite } from '../check/check-site.js';

export async function runCheck(target = 'llms'): Promise<{ text: string; hasErrors: boolean }> {
  const findings = /^https?:\/\//.test(target) ? await checkSite(target) : checkLlmsFolder(target);
  const count = (level: Finding['level']) => findings.filter((finding) => finding.level === level).length;
  const lines = findings.map((finding) => `${finding.level}: ${finding.message}`);
  return { text: [...lines, `${target}: ${count('error')} errors, ${count('warning')} warnings`].join('\n'), hasErrors: count('error') > 0 };
}
