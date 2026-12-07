// Hook do painel (aidlc/spaces/default/knowledge/aidlc-site/index.html). Regenera o site quando:
//   - PostToolUse/Bash: comandos do fluxo que mudam o andamento
//     (`orchestrate report`, `state unit start|complete`, `log review`, `jump reopen`);
//   - PostToolUse/Write|Edit: edição de um artefato do registro, do plano de Bolts ou dos arquivos curados do painel;
//   - Stop: fim de cada resposta, para o painel nunca ficar para trás do que foi feito.
// Nunca falha o fluxo: qualquer erro é engolido e o hook sai com 0.
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const FLOW_CMD = /aidlc\s+engine\s+(orchestrate\s+report|state\s+unit\s+(start|complete)|log\s+review|jump\s+reopen)\b/;
// artefatos do registro (menos a auditoria, o motor e o index.html gerado) e os arquivos curados
const WATCHED = /(\/intents\/[^/]+\/(?!audit\/|\.aidlc)[^\n]*\.(md|json)$)|(aidlc-site\/(diagramas\.md|estimativas\.json|viewer\.html|generate\.mjs)$)/;

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => { raw += c; });
process.stdin.on('end', () => {
  try {
    const input = JSON.parse(raw || '{}');
    const event = String(input?.hook_event_name ?? 'PostToolUse');
    const cmd = String(input?.tool_input?.command ?? '');
    const path = String(input?.tool_input?.file_path ?? '').split('\\').join('/');
    const viaFlow = FLOW_CMD.test(cmd);
    const viaEdit = !!path && WATCHED.test(path);
    if (event !== 'Stop' && !viaFlow && !viaEdit) return;

    const gen = join(dirname(fileURLToPath(import.meta.url)), 'generate.mjs');
    const r = spawnSync(process.execPath, [gen], { encoding: 'utf8', timeout: 20000 });
    // Só os comandos do fluxo avisam o agente; edições e o fim da resposta regeneram em silêncio.
    if (!viaFlow || event === 'Stop') return;
    const lines = String(r.stdout || '').trim().split(/\r?\n/);
    const msg = r.status === 0
      ? 'Painel do projeto atualizado (aidlc/spaces/default/knowledge/aidlc-site/index.html). ' + (lines.find((l) => l.startsWith('Agora no painel')) || '') + ' Não é preciso rodar o gerador de novo.'
      : 'O painel do projeto NÃO foi atualizado (o gerador falhou). Rode: node aidlc/spaces/default/knowledge/aidlc-site/generate.mjs';
    process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: msg } }));
  } catch { /* nunca bloquear o fluxo */ }
});
