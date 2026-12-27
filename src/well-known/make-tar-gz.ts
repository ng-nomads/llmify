/**
 * A small writer for `.tar.gz` archives in the ustar format. The same files always give the same
 * bytes: the paths are sorted, each time is 0 and the gzip header is fixed.
 */
import { gzipSync } from 'node:zlib';
import type { FileMap } from '../output/write-files.js';

const BLOCK = 512;
/** The length of the name field and of the prefix field of a tar header. */
const MAX_NAME = 100;
const MAX_PREFIX = 155;

export function makeTarGz(files: FileMap): Uint8Array {
  const paths = [...files.keys()].sort();
  const entries = paths.flatMap((path) => writeEntry(path, Buffer.from(files.get(path) as string)));
  // Two empty blocks end a tar archive.
  return compress(Buffer.concat([...entries, Buffer.alloc(2 * BLOCK)]));
}

/** The header, the content and the zeros that fill the last block. */
function writeEntry(path: string, content: Buffer): Buffer[] {
  const padding = Buffer.alloc((BLOCK - (content.length % BLOCK)) % BLOCK);
  return [writeHeader(path, content.length), content, padding];
}

function writeHeader(path: string, size: number): Buffer {
  const { name, prefix } = splitPath(path);
  const header = Buffer.alloc(BLOCK);
  header.write(name, 0);
  header.write(toOctal(0o644, 8), 100);
  header.write(toOctal(0, 8), 108); // user id
  header.write(toOctal(0, 8), 116); // group id
  header.write(toOctal(size, 12), 124);
  header.write(toOctal(0, 12), 136); // time of change
  header.write('0', 156); // a regular file
  header.write('ustar\u000000', 257);
  header.write(prefix, 345);
  writeChecksum(header);
  return header;
}

/** A number as octal text with leading zeros and a final NUL. */
const toOctal = (value: number, width: number): string => `${value.toString(8).padStart(width - 1, '0')}\0`;

/** The checksum is the sum of all header bytes, with spaces in the checksum field. */
function writeChecksum(header: Buffer): void {
  header.fill(' ', 148, 156);
  const sum = header.reduce((total, byte) => total + byte, 0);
  header.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148);
}

/** A long path goes into two fields. The split is at a slash. */
function splitPath(path: string): { name: string; prefix: string } {
  if (Buffer.byteLength(path) <= MAX_NAME) return { name: path, prefix: '' };
  for (let slash = path.indexOf('/'); slash !== -1; slash = path.indexOf('/', slash + 1)) {
    const prefix = path.slice(0, slash);
    const name = path.slice(slash + 1);
    if (Buffer.byteLength(prefix) <= MAX_PREFIX && Buffer.byteLength(name) <= MAX_NAME) return { name, prefix };
  }
  throw new Error(`The path "${path}" is too long for a tar archive.`);
}

/** Byte 9 of a gzip header names the operating system. 255 means "unknown". */
function compress(data: Buffer): Uint8Array {
  const gzip = gzipSync(data, { level: 9 });
  gzip[9] = 255;
  return gzip;
}
