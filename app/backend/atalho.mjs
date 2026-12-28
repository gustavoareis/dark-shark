// Cria o atalho "Dark Shark" na área de trabalho: dois cliques abrem o app (app.mjs) no navegador.
//
//   node atalho.mjs [<pastaDosCanais>] [--remover] [--mostrar]
//
// Padrão: ~/canais. Rode a cópia instalada (~/.claude/skills ou ~/.agents/skills/canal-painel/tools/atalho.mjs): o atalho aponta para
// a pasta de onde este arquivo foi rodado. Copiar as skills de novo por cima não quebra o atalho.
//   Windows: "Dark Shark.lnk" na área de trabalho (inclusive a do OneDrive), que roda o node numa janela
//            minimizada na barra de tarefas. Fechar essa janela fecha o app. Dois cliques com o app já aberto só
//            abrem o navegador de novo.
//   Mac:     "Dark Shark.command" na mesa.   Linux: dark-shark.desktop na área de trabalho.
// --remover apaga o atalho. --mostrar só imprime o script do PowerShell, sem criar nada (para conferir).
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2), opts = {}, pos = [];
for (const a of args) { if (a.startsWith('--')) opts[a.slice(2)] = true; else pos.push(a); }
if (pos[0] === 'ajuda' || opts.ajuda) { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\nimport')[0]); process.exit(0); }

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const APP = path.join(AQUI, 'app.mjs'), ICONE = path.resolve(AQUI, '../frontend/atalho.ico'), ICONE_PNG = path.resolve(AQUI, '../frontend/icone.png');
const RAIZ = path.resolve(pos[0] || path.join(os.homedir(), 'canais'));
const NODE = process.execPath, NOME = 'Dark Shark', NOME_ANTIGO = 'Central dos Canais'; // o atalho com o nome antigo é trocado pelo novo
if (!fs.existsSync(APP)) { console.error(`Não achei ${APP}.`); process.exit(1); }
if (!opts.mostrar) fs.mkdirSync(RAIZ, { recursive: true });

if (process.platform === 'win32' || opts.mostrar) {
  const q = (s) => `'${String(s).replace(/'/g, "''")}'`; // string do PowerShell entre aspas simples
  const ps = opts.remover
    ? `$l = Join-Path ([Environment]::GetFolderPath('Desktop')) ${q(NOME + '.lnk')}
if (Test-Path -LiteralPath $l) { Remove-Item -LiteralPath $l; Write-Output "Atalho removido: $l" } else { Write-Output "Nenhum atalho em $l" }`
    : `$ProgressPreference = 'SilentlyContinue'
$antigo = Join-Path ([Environment]::GetFolderPath('Desktop')) ${q(NOME_ANTIGO + '.lnk')}
if (Test-Path -LiteralPath $antigo) { Remove-Item -LiteralPath $antigo; Write-Output "Atalho antigo removido: $antigo" }
$l = Join-Path ([Environment]::GetFolderPath('Desktop')) ${q(NOME + '.lnk')}
$s = (New-Object -ComObject WScript.Shell).CreateShortcut($l)
$s.TargetPath = ${q(NODE)}
$s.Arguments = ${q(`"${APP}" "${RAIZ}"`)}
$s.WorkingDirectory = ${q(RAIZ)}
$s.WindowStyle = 7
$s.IconLocation = ${q(ICONE)} + ',0'
$s.Description = 'Abre o Dark Shark. Fechar a janela do Node na barra de tarefas fecha o app.'
$s.Save()
Write-Output "Atalho criado: $l"
try { Start-Process -FilePath (Join-Path (Join-Path $env:SystemRoot 'System32') 'ie4uinit.exe') -ArgumentList '-show' -WindowStyle Hidden -ErrorAction Stop } catch { } # o Windows guarda ícones em cache: isto faz ele ler o novo`;
  if (opts.mostrar) { console.log(ps); process.exit(0); }
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(ps, 'utf16le').toString('base64')], { encoding: 'utf8' });
  const saida = ((r.stdout || '') + (r.stderr || '')).trim();
  if (r.status !== 0) { console.error(`O PowerShell não conseguiu ${opts.remover ? 'remover' : 'criar'} o atalho:\n${saida || r.error}`); process.exit(1); }
  console.log(saida);
} else {
  const mesa = [path.join(os.homedir(), 'Desktop'), path.join(os.homedir(), 'Área de Trabalho'), path.join(os.homedir(), 'Área de trabalho')].find((d) => fs.existsSync(d)) || path.join(os.homedir(), 'Desktop');
  const mac = process.platform === 'darwin';
  const f = path.join(mesa, mac ? `${NOME}.command` : 'dark-shark.desktop');
  if (opts.remover) { if (fs.existsSync(f)) { fs.unlinkSync(f); console.log(`Atalho removido: ${f}`); } else console.log(`Não havia atalho em ${f}`); process.exit(0); }
  fs.mkdirSync(mesa, { recursive: true });
  const aspas = (s) => `"${String(s).replace(/(["\\$`])/g, '\\$1')}"`;
  fs.writeFileSync(f, mac
    ? `#!/bin/sh\n# ${NOME}: fechar esta janela fecha o app\nexec ${aspas(NODE)} ${aspas(APP)} ${aspas(RAIZ)}\n`
    : `[Desktop Entry]\nType=Application\nName=${NOME}\nComment=Abre o Dark Shark no navegador\nExec=${aspas(NODE)} ${aspas(APP)} ${aspas(RAIZ)}\nIcon=${ICONE_PNG}\nTerminal=true\n`);
  fs.chmodSync(f, 0o755);
  console.log(`Atalho criado: ${f}${mac ? '' : '\n(se o ambiente pedir, clique com o botão direito nele e escolha "Permitir executar")'}`);
}
