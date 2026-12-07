// Registra os hooks do painel em .claude/settings.json. Idempotente: só acrescenta o que falta.
//   PostToolUse / Bash          -> comandos do fluxo (report, state unit, log review, jump reopen)
//   PostToolUse / Write|Edit    -> edição de artefatos, do plano de Bolts e dos arquivos do painel
//   Stop                        -> fim de cada resposta
// Rode FORA do agente, no terminal da sessão: ! node aidlc/spaces/default/knowledge/aidlc-site/install-hook.mjs
// Depois, aprove os hooks em /hooks e reinicie o Claude Code.
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', '..');
const settingsPath = join(root, '.claude', 'settings.json');
const command = 'node "$CLAUDE_PROJECT_DIR/aidlc/spaces/default/knowledge/aidlc-site/hook.mjs"';

const settings = JSON.parse(readFileSync(settingsPath, 'utf8'));
const hooks = (settings.hooks ||= {});
const wanted = [
  ['PostToolUse', 'Bash'],
  ['PostToolUse', 'Write|Edit'],
  ['Stop', null],
];
const has = (list, matcher) => list.some((e) => (matcher === null ? !e.matcher : e.matcher === matcher) && (e.hooks || []).some((h) => h.command === command));

const added = [];
let backedUp = false;
for (const [event, matcher] of wanted) {
  const list = (hooks[event] ||= []);
  if (has(list, matcher)) continue;
  if (!backedUp) { copyFileSync(settingsPath, settingsPath + '.bak-aidlc-site'); backedUp = true; }
  const entry = { ...(matcher ? { matcher } : {}), hooks: [{ type: 'command', command, timeout: 30 }] };
  const at = matcher ? list.map((e) => e.matcher).lastIndexOf(matcher) : -1;
  list.splice(at >= 0 ? at + 1 : list.length, 0, entry);
  added.push(matcher ? `${event}/${matcher}` : event);
}
if (!added.length) { console.log('Os hooks do painel já estão registrados. Nada a fazer.'); process.exit(0); }
writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + '\n', 'utf8');
console.log(`Hooks registrados em .claude/settings.json: ${added.join(', ')} (cópia em settings.json.bak-aidlc-site). Aprove-os em /hooks e reinicie o Claude Code.`);
