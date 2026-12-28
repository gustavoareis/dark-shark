// node tools/sheet.mjs <dirOfJpgs> <out.jpg> [cols]  - contact sheet of stills (ffmpeg tile)
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const [dir, out, cols = 8] = process.argv.slice(2);
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.jpg')).sort();
const list = path.join(dir, 'list.txt');
fs.writeFileSync(list, files.map((f) => `file '${path.resolve(dir, f).split(path.sep).join('/')}'`).join('\n'));
const rows = Math.ceil(files.length / cols);
execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-vf', `scale=270:480,tile=${cols}x${rows}`, '-frames:v', '1', out]);
console.log(`${out}: ${files.length} stills`);
