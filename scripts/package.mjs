// Builds dist/sweep-<version>.zip: only the files Chrome needs, ready for the
// Chrome Web Store, Edge Add-ons, or a GitHub Release.
import { readFileSync, readdirSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname, posix } from 'node:path';
import { deflateRawSync, crc32 } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// What ships. Anything not listed here (docs, tests, scripts, the source
// artwork) stays out.
const TOP_LEVEL = [
  'manifest.json',
  'background.js',
  'popup.html', 'popup.css', 'popup.js',
  'welcome.html', 'welcome.css', 'welcome.js',
];
const files = [
  ...TOP_LEVEL,
  ...readdirSync(join(root, 'src')).filter((f) => f.endsWith('.js')).map((f) => `src/${f}`),
  ...readdirSync(join(root, 'icons')).filter((f) => /^icon-\d+\.png$/.test(f)).map((f) => `icons/${f}`),
].sort();

// Make sure every file the extension points at is in the zip, so a new page
// or module can't be forgotten here.
function referencedFiles() {
  const manifest = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'));
  const refs = new Set([
    manifest.background.service_worker,
    manifest.action.default_popup,
    ...Object.values(manifest.action.default_icon),
    ...Object.values(manifest.icons),
  ]);
  const local = (p) => !/^[a-z]+:/i.test(p) && !p.startsWith('/') && !p.startsWith('#');
  for (const file of files) {
    const text = file.endsWith('.png') ? '' : readFileSync(join(root, file), 'utf8');
    const found = file.endsWith('.html')
      ? [...text.matchAll(/\b(?:src|href)="([^"]+)"/g)]
      : file.endsWith('.js')
        ? [...text.matchAll(/(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)'([^']+)'/g),
           ...text.matchAll(/getURL\('([^']+)'\)|\burl:\s*'([^':]+\.html)'/g)]
        : [];
    for (const m of found) {
      const ref = m[1] ?? m[2];
      if (ref && local(ref)) refs.add(posix.normalize(posix.join(posix.dirname(file), ref)));
    }
  }
  return refs;
}

const missing = [...referencedFiles()].filter((f) => !files.includes(f));
const absent = files.filter((f) => !existsSync(join(root, f)));
if (missing.length || absent.length) {
  if (missing.length) console.error(`Referenced but not packaged: ${missing.join(', ')}`);
  if (absent.length) console.error(`Listed but not on disk: ${absent.join(', ')}`);
  process.exit(1);
}

// A minimal zip writer. Timestamps are fixed so the same source gives the same zip.
const DOS_TIME = 0;
const DOS_DATE = (2026 - 1980) << 9 | 1 << 5 | 1; // 2026-01-01

function zip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const packed = deflateRawSync(data, { level: 9 });
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);        // version needed
    local.writeUInt16LE(0x0800, 6);    // UTF-8 names
    local.writeUInt16LE(8, 8);         // deflate
    local.writeUInt16LE(DOS_TIME, 10);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    locals.push(local, nameBuf, packed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);      // made by
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(DOS_TIME, 12);
    central.writeUInt16LE(DOS_DATE, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(packed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBuf);

    offset += local.length + nameBuf.length + packed.length;
  }
  const dir = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, dir, end]);
}

const { version } = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'));
const out = join(root, 'dist', `sweep-${version}.zip`);
mkdirSync(dirname(out), { recursive: true });
const archive = zip(files.map((name) => ({ name, data: readFileSync(join(root, name)) })));
writeFileSync(out, archive);
console.log(`dist/sweep-${version}.zip  ${files.length} files, ${(archive.length / 1024).toFixed(1)} KB`);
for (const f of files) console.log(`  ${f}`);
