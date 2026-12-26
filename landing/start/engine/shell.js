/** Shell helpers: quoting and the layout of long commands. */

/** A shell word: plain when safe, else in single quotes. */
export function quote(value) {
  if (/^[A-Za-z0-9@%+=:,./_-]+$/.test(value)) return value;
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

/** A flag and its value. A value that starts with "-" is joined with "=", so it is not read as a flag. */
export function flag(name, value) {
  return value.startsWith('-') ? [`${name}=${quote(value)}`] : [name, quote(value)];
}

/** One command from its words. A command longer than 80 characters goes on more lines, one flag per line. */
export function command(words) {
  const parts = [];
  for (const word of words) {
    if (word.startsWith('--') || parts.length === 0) parts.push(word);
    else parts[parts.length - 1] += ` ${word}`;
  }
  const line = parts.join(' ');
  return line.length <= 80 ? line : parts.join(' \\\n  ');
}
