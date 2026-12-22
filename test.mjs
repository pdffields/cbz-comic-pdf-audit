import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { auditCbzBuffer } from './cli.mjs';

function makeStoredZip(files) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const nameBuf = Buffer.from(name, 'utf8');
    const dataBuf = Buffer.from(content, 'utf8');
    const crc = zlib.crc32(dataBuf) >>> 0;
    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(dataBuf.length, 18);
    local.writeUInt32LE(dataBuf.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    nameBuf.copy(local, 30);
    locals.push(local, dataBuf);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(dataBuf.length, 20);
    central.writeUInt32LE(dataBuf.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);
    centrals.push(central);
    offset += local.length + dataBuf.length;
  }
  const cdBuf = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(Object.keys(files).length, 8);
  eocd.writeUInt16LE(Object.keys(files).length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cdBuf, eocd]);
}

const sampleCbz = makeStoredZip({
  'ComicInfo.xml': '<ComicInfo><Title>Issue 1</Title></ComicInfo>',
  '__MACOSX/._page1.jpg': 'junk',
  'page10.jpg': 'img10',
  'page2.jpg': 'img2',
  'page1.png': 'img1'
});
const r = auditCbzBuffer(sampleCbz);
assert.equal(r.pageCount, 3);
assert.equal(r.junkCount, 1);
assert.equal(r.hasComicInfoXml, true);
assert.equal(r.firstPage, 'page1.png');
assert.equal(r.lastPage, 'page10.jpg');
assert.equal(r.naturalSortDiffersFromLexicographic, true);

assert.throws(() => auditCbzBuffer(Buffer.from('not a cbz')), /valid ZIP\/CBZ/);
console.log('ALL 3 cbz-comic-pdf-audit TESTS PASSED');
