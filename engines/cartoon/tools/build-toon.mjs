// node tools/build-toon.mjs  - web/toon.js = web/toonbase.js (Pen library, MIT) + web/castx.js (story cast) in one module scope
import fs from 'node:fs';
fs.writeFileSync('web/toon.js', fs.readFileSync('web/toonbase.js', 'utf8') + '\n' + fs.readFileSync('web/castx.js', 'utf8'));
console.log('web/toon.js rebuilt');
