import { recurso } from '../core/recursos.mjs';

try { console.log(recurso(process.argv[2])); }
catch (e) { console.error(e.message); process.exitCode = 1; }
