#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|bmp)$/i;

function naturalCompare(a, b) {
  return a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' });
}

function findEocdOffset(buf) {
  const minOffset = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= minOffset; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) return i;
  }
  return -1;
}

export function auditCbzBuffer(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 22 || buf.readUInt32LE(0) !== 0x04034b50) {
    throw new Error('Input file is not a valid ZIP/CBZ archive.');
  }
  const eocd = findEocdOffset(buf);
  if (eocd < 0) throw new Error('ZIP End-of-Central-Directory record not found.');
  const cdCount = buf.readUInt16LE(eocd + 10);
  let pos = buf.readUInt32LE(eocd + 16);

  const imagePages = [];
  const junkEntries = [];
  const formatCounts = { jpg: 0, png: 0, webp: 0, gif: 0, bmp: 0 };
  let hasComicInfoXml = false;
  let totalUncompressedBytes = 0;

  for (let i = 0; i < cdCount && pos + 46 <= buf.length; i++) {
    if (buf.readUInt32LE(pos) !== 0x02014b50) break;
    const uncompSize = buf.readUInt32LE(pos + 24);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const name = buf.subarray(pos + 46, pos + 46 + nameLen).toString('utf8');
    pos += 46 + nameLen + extraLen + commentLen;
    totalUncompressedBytes += uncompSize;

    if (name.endsWith('/')) continue;
    const base = path.posix.basename(name);
    if (name.includes('__MACOSX/') || base === '.DS_Store' || base === 'Thumbs.db' || base.startsWith('._')) {
      junkEntries.push(name);
      continue;
    }
    if (base.toLowerCase() === 'comicinfo.xml') {
      hasComicInfoXml = true;
      continue;
    }
    const extMatch = IMAGE_EXT_RE.exec(base);
    if (extMatch) {
      const ext = extMatch[1].toLowerCase();
      const key = ext === 'jpeg' ? 'jpg' : ext;
      formatCounts[key] = (formatCounts[key] || 0) + 1;
      imagePages.push({ name, bytes: uncompSize });
    }
  }

  imagePages.sort((a, b) => naturalCompare(a.name, b.name));
  const lexicographicMismatch =
    imagePages.length > 1 &&
    imagePages.map((p) => p.name).join('\n') !==
      [...imagePages].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)).map((p) => p.name).join('\n');

  return {
    pageCount: imagePages.length,
    junkCount: junkEntries.length,
    hasComicInfoXml,
    formatCounts,
    totalUncompressedBytes,
    naturalSortDiffersFromLexicographic: lexicographicMismatch,
    firstPage: imagePages[0]?.name || null,
    lastPage: imagePages[imagePages.length - 1]?.name || null
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const jsonMode = args.includes('--json');
  const filePath = args.find((a) => !a.startsWith('--'));
  if (!filePath) {
    console.error('Usage: cbz-comic-pdf-audit <issue.cbz> [--json]');
    process.exit(1);
  }
  const report = auditCbzBuffer(fs.readFileSync(path.resolve(filePath)));
  if (jsonMode) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`Pages: ${report.pageCount} | ComicInfo.xml: ${report.hasComicInfoXml} | Junk skipped: ${report.junkCount}`);
    console.log(`Formats: JPG=${report.formatCounts.jpg} PNG=${report.formatCounts.png} WebP=${report.formatCounts.webp}`);
    console.log(`Natural Sort Fix Needed: ${report.naturalSortDiffersFromLexicographic}`);
    console.log('Offline CBZ to PDF converter: https://www.pdffields.com/cbz-to-pdf');
  }
  process.exit(report.pageCount > 0 ? 0 : 2);
}
