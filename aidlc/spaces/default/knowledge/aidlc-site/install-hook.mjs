// Registra o hook do painel em .claude/settings.json (PostToolUse, matcher Bash). Idempotente.
// Rode FORA do agente, no terminal da sessão: ! node aidlc/spaces/default/knowledge/aidlc-site/install-hook.mjs
// Depois, aprove o hook em /hooks e reinicie o Claude Code.
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', '..');
const settingsPath = join(root, '.claude', 'settings.json');
const command = 'node "$CLAUDE_PROJECT_DIR/aidlc/spaces/default/knowledge/aidlc-site/hook.mjs"';

const settings = JSON.parse(readFileSync(settingsPath, 'utf8'));
const post = (settings.hooks ||= {}).PostToolUse ||= [];
if (post.some((e) => (e.hooks || []).some((h) => h.command === command))) {
  console.log('O hook do painel já está registrado. Nada a fazer.');
  process.exit(0);
}
copyFileSync(settingsPath, settingsPath + '.bak-aidlc-site');
const at = post.findIndex((e) => e.matcher === 'Bash');
const entry = { matcher: 'Bash', hooks: [{ type: 'command', command, timeout: 30 }] };
post.splice(at >= 0 ? at + 1 : post.length, 0, entry);
writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + '\n', 'utf8');
console.log('Hook registrado em .claude/settings.json (cópia em settings.json.bak-aidlc-site). Aprove-o em /hooks e reinicie o Claude Code.');
