# Instala as skills no Claude Code e no Codex com LINKS para a pasta skills/ deste repositório.
# Assim o que está no repositório é sempre o que o Claude e o Codex usam: não precisa copiar de novo depois de mudar algo.
#
#   powershell -ExecutionPolicy Bypass -File .\instalar.ps1 [-Canais C:\caminho\canais] [-SemAtalho] [-SemPlaywright]
#
# O que faz (pode rodar de novo quantas vezes quiser):
#   1. Em ~/.claude/skills (Claude Code) e ~/.agents/skills (Codex), troca cada cópia antiga por um link (junction)
#      para skills/<nome> deste repositório. As cópias antigas vão para <pasta>-backup/<data>/ (nada é apagado).
#      Chave da pesquisa (key.txt) e cliente OAuth (client_secret.json) que só existiam na cópia são trazidos para o
#      repositório (fora do git).
#   2. Tira as skills com nomes de versões antigas (free-voice, cartoon-short, publicacao...), também para o backup.
#   3. Instala o Playwright e o Chromium uma vez só, na pasta dos canais (todos os vídeos usam o mesmo).
#   4. Cria o atalho "Dark Shark" na área de trabalho.
#   5. Roda o verificador e mostra o que ainda falta configurar.
param(
  [string]$Canais = (Join-Path $HOME 'canais'),
  [switch]$SemAtalho,
  [switch]$SemPlaywright
)
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $MyInvocation.MyCommand.Path
$origem = Join-Path $repo 'skills'
$destino = Join-Path $HOME '.claude\skills'                      # Claude Code
$destinos = @($destino, (Join-Path $HOME '.agents\skills'))       # e Codex (a mesma pasta serve a outros agentes)
$quando = Get-Date -Format 'yyyy-MM-dd_HHmmss'
$backup = $null
$segredos = @('key.txt', 'client_secret.json')
$velhas = @{ 'free-voice' = 'voz'; 'cartoon-short' = 'video-cartoon'; 'low-poly-short-generico' = 'video-low-poly'; 'low-poly-short-mago' = 'video-low-poly';
             'videos-animados' = 'video-animado'; 'pesquisa-tendencias' = 'canal-pesquisa'; 'publicacao' = 'canal-publicacao'; 'producao-em-serie' = 'canal-producao' }

if (-not (Get-Command node -ErrorAction SilentlyContinue) -or [int](node -p 'parseInt(process.versions.node)') -lt 20) { Write-Host 'Instale o Node 20+ antes (winget install OpenJS.NodeJS.LTS) e rode de novo.' -ForegroundColor Red; exit 1 }
$skills = Get-ChildItem -LiteralPath $origem -Directory | Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName 'SKILL.md') }

function Guardar([string]$pasta, [string]$skillNova) {
  # traz os segredos que só existem na cópia antiga e move a pasta para o backup
  foreach ($s in $segredos) {
    $de = Join-Path $pasta $s; $para = Join-Path (Join-Path $origem $skillNova) $s
    if ((Test-Path -LiteralPath $de) -and -not (Test-Path -LiteralPath $para)) { Copy-Item -LiteralPath $de $para; Write-Host "  trouxe $s para skills\$skillNova" }
  }
  New-Item -ItemType Directory -Force $script:backup | Out-Null
  Move-Item -LiteralPath $pasta (Join-Path $script:backup (Split-Path $pasta -Leaf))
}
function EhLink($item) { return $item -and ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) }

foreach ($d in $destinos) {
  $script:backup = $d + '-backup\' + $quando
  Write-Host "`n1. Ligando as skills em $d" -ForegroundColor Cyan
  New-Item -ItemType Directory -Force $d | Out-Null
  foreach ($s in $skills) {
    $alvo = Join-Path $d $s.Name
    $item = Get-Item -LiteralPath $alvo -Force -ErrorAction SilentlyContinue
    if (EhLink $item) {
      if (@($item.Target) -contains $s.FullName) { Write-Host "  ok       $($s.Name)"; continue }
      # Um link antigo pode apontar para um repositório que já mudou de nome.
      # Guarda só o link, preservando a pasta de destino.
      New-Item -ItemType Directory -Force $backup | Out-Null
      [System.IO.Directory]::Move($alvo, (Join-Path $backup $s.Name))
    } elseif ($item) {
      Guardar $alvo $s.Name
    }
    New-Item -ItemType Junction -Path $alvo -Target $s.FullName | Out-Null
    Write-Host "  ligado   $($s.Name)"
  }
}
$backup = Join-Path $HOME ('.claude\skills-backup\' + $quando)

Write-Host "`n2. Skills de versões antigas (Claude Code)" -ForegroundColor Cyan
$achou = $false
foreach ($n in $velhas.Keys) {
  $p = Join-Path $destino $n
  if (Test-Path -LiteralPath $p) { $achou = $true; Guardar $p $velhas[$n]; Write-Host "  removida $n (backup em $backup)" }
}
if (-not $achou) { Write-Host '  nenhuma' }

New-Item -ItemType Directory -Force $Canais | Out-Null
if (-not $SemPlaywright) {
  Write-Host "`n3. Playwright (render dos vídeos) em $Canais" -ForegroundColor Cyan
  Push-Location $Canais
  try {
    if (-not (Test-Path 'package.json')) { Set-Content -Path 'package.json' -Value '{ "name": "canais", "private": true, "type": "module" }' -Encoding ascii }
    if (-not (Test-Path 'node_modules\playwright')) { npm i --no-audit --no-fund playwright; if ($LASTEXITCODE) { Write-Host '  npm falhou: o primeiro vídeo tenta de novo.' -ForegroundColor Yellow } }
    else { Write-Host '  já instalado' }
    npx --yes playwright install chromium-headless-shell
  } finally { Pop-Location }
}

if (-not $SemAtalho) {
  Write-Host "`n4. Atalho na área de trabalho" -ForegroundColor Cyan
  node (Join-Path $destino 'canal-painel\tools\atalho.mjs') $Canais
}

Write-Host "`n5. Verificação" -ForegroundColor Cyan
node (Join-Path $destino 'canal-painel\tools\verificar.mjs') $Canais
Write-Host "`nPronto. Abra o Dark Shark pelo atalho (ou: node `"$destino\canal-painel\tools\app.mjs`")." -ForegroundColor Green
Write-Host 'O passo a passo do que falta configurar está em docs\primeiro-uso.md.'
