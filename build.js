// Makes the two folders the browsers can load, and the zip files their stores take.
// Chrome, Edge, Brave, Opera and Vivaldi share one. Firefox needs its own lines in the manifest.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { crc32, deflateRawSync } from 'node:zlib';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const manifest = { ...JSON.parse(readFileSync('src/manifest.json', 'utf8')), version };
const KINDS = {
  chrome: { minimum_chrome_version: '120', background: { service_worker: 'background.js', type: 'module' } },
  firefox: {
    background: { scripts: ['background.js'], type: 'module' },
    browser_specific_settings: { gecko: { id: 'stemail-for-gmail@maricstefan.github.io', strict_min_version: '140.0', data_collection_permissions: { required: ['none'] } } },
  },
};

function zip(folder) {
  const parts = [];
  const index = [];
  let at = 0;
  const files = readdirSync(folder, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name)).sort();
  for (const file of files) {
    const name = Buffer.from(relative(folder, file).replaceAll('\\', '/'));
    const data = readFileSync(file);
    const packed = deflateRawSync(data, { level: 9 });
    const info = Buffer.alloc(26); // from "version needed" to "extra length"; the date is fixed so equal files give equal zips
    info.writeUInt16LE(20, 0); info.writeUInt16LE(0x800, 2); info.writeUInt16LE(8, 4); info.writeUInt16LE(0x5a21, 8);
    info.writeUInt32LE(crc32(data), 10); info.writeUInt32LE(packed.length, 14); info.writeUInt32LE(data.length, 18); info.writeUInt16LE(name.length, 22);
    parts.push(Buffer.from('PK\x03\x04', 'latin1'), info, name, packed);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(at, 10);
    index.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), info, tail, name);
    at += 30 + name.length + packed.length;
  }
  const list = Buffer.concat(index);
  const end = Buffer.alloc(22);
  end.write('PK\x05\x06', 'latin1'); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(list.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, list, end]);
}

mkdirSync('dist', { recursive: true });
for (const [kind, extra] of Object.entries(KINDS)) {
  const folder = join('dist', kind);
  rmSync(folder, { recursive: true, force: true });
  cpSync('src', folder, { recursive: true });
  writeFileSync(join(folder, 'manifest.json'), `${JSON.stringify({ ...manifest, ...extra }, null, 2)}\n`);
  const file = join('dist', `stemail-for-gmail-${kind}-${version}.zip`);
  const data = zip(folder);
  writeFileSync(file, data);
  console.log(`${file}  ${(data.length / 1024).toFixed(0)} KB`);
}
