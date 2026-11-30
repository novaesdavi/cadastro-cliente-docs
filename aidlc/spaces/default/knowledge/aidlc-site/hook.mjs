// Hook de PostToolUse (matcher Bash). Depois de qualquer `aidlc engine orchestrate report ...`
// regenera o site em aidlc/spaces/default/knowledge/aidlc-site/index.html.
// Nunca falha o fluxo: qualquer erro é engolido e o hook sai com 0.
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => { raw += c; });
process.stdin.on('end', () => {
  try {
    const input = JSON.parse(raw || '{}');
    const cmd = String(input?.tool_input?.command ?? '');
    if (!/aidlc\s+engine\s+orchestrate\s+report\b/.test(cmd)) return;
    const gen = join(dirname(fileURLToPath(import.meta.url)), 'generate.mjs');
    spawnSync(process.execPath, [gen], { stdio: 'ignore', timeout: 20000 });
  } catch { /* nunca bloquear o fluxo */ }
});
