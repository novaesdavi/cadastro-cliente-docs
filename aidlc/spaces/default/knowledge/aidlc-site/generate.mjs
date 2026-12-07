// Gera aidlc/spaces/default/knowledge/aidlc-site/index.html a partir dos artefatos do AI-DLC.
// Uso: node aidlc/spaces/default/knowledge/aidlc-site/generate.mjs
// O hook de PostToolUse (.claude/settings.json) roda este arquivo depois de cada `orchestrate report`.
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const siteDir = dirname(fileURLToPath(import.meta.url));
const spaceDir = join(siteDir, '..', '..');            // aidlc/spaces/default
const intentsDir = join(spaceDir, 'intents');

function activeIntent() {
  try {
    const slug = readFileSync(join(intentsDir, 'active-intent'), 'utf8').trim().split(/\r?\n/)[0];
    if (slug && existsSync(join(intentsDir, slug))) return slug;
  } catch { /* cai para a primeira pasta */ }
  const dirs = readdirSync(intentsDir).filter((d) => statSync(join(intentsDir, d)).isDirectory() && !d.startsWith('.'));
  return dirs[0];
}

const intent = activeIntent();
const record = join(intentsDir, intent);

// ---- estado: lista de etapas e andamento ---------------------------------
const stateText = readFileSync(join(record, 'aidlc-state.md'), 'utf8');
const field = (name) => (stateText.match(new RegExp(`\\*\\*${name}\\*\\*:\\s*(.*)`)) || [])[1]?.trim() || '';
const stages = [];
let phase = '';
for (const line of stateText.split(/\r?\n/)) {
  const h = line.match(/^###\s+(\w+)\s+PHASE/);
  if (h) { phase = h[1].toLowerCase(); continue; }
  const m = line.match(/^- \[(.)\] ([\w-]+) — (\w+)/);
  if (m) stages.push({ slug: m[2], mark: m[1], exec: m[3], phase });
}
const state = {
  project: field('Project'),
  scope: field('Scope'),
  depth: field('Depth'),
  startDate: field('Start Date'),
  inProgress: field('In Progress'),
  currentPhase: (stateText.match(/- \*\*(\w+)\*\*: Active/) || [])[1] || '',
  stages,
};

// ---- artefatos: todo .md e .json do registro (menos o motor e a auditoria) ---
const skip = new Set(['.aidlc-engine', 'audit', 'node_modules']);
const files = {};
function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (skip.has(name) || name.startsWith('.')) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) { walk(full); continue; }
    if (!/\.(md|json)$/.test(name) || name === 'aidlc-state.md' || name === 'runtime-graph.json') continue;
    if (st.size > 600000) continue;
    files[relative(record, full).split(sep).join('/')] = readFileSync(full, 'utf8');
  }
}
walk(record);

const slugs = new Set(stages.map((s) => s.slug));
const stageFiles = {};
for (const path of Object.keys(files)) {
  const seg = path.split('/');
  const slug = seg.slice(0, -1).find((s) => slugs.has(s)) || '_outros';
  (stageFiles[slug] ||= []).push(path);
}

// ---- fontes curadas e documentos de origem ---------------------------------
const curated = {};
const diagramas = join(siteDir, 'diagramas.md');
if (existsSync(diagramas)) curated.diagramas = readFileSync(diagramas, 'utf8');
const est = join(siteDir, 'estimativas.json');
if (existsSync(est)) { try { curated.estimativas = JSON.parse(readFileSync(est, 'utf8')); } catch { /* ignora JSON inválido */ } }
const prd = join(spaceDir, 'knowledge', 'documents', 'PRD.md');
if (existsSync(prd)) curated.prd = readFileSync(prd, 'utf8');

// ---- execução por unidade e etapa (lida da auditoria) ------------------------
// O aidlc-state.md só marca a etapa como concluída quando TODAS as unidades terminam, e não diz qual
// unidade está em andamento. A auditoria tem unidade, etapa e horário em cada evento.
function readExecution() {
  const dir = join(record, 'audit');
  const events = [];
  if (existsSync(dir)) {
    for (const name of readdirSync(dir)) {
      if (!name.endsWith('.md')) continue;
      const text = readFileSync(join(dir, name), 'utf8');
      for (const block of text.split(/\r?\n---\r?\n/)) {
        const f = {};
        for (const m of block.matchAll(/^\*\*([^*\n]+)\*\*:[ \t]*(.*)$/gm)) if (!(m[1] in f)) f[m[1]] = m[2].trim();
        if (!f.Timestamp || !f.Event) continue;
        let stage = f.Stage || f['Stage slug'] || '';
        let unit = f.Unit || '';
        const ctx = (f.Context || '').split('>').map((s) => s.trim());
        if (ctx[0] === 'construction' && ctx.length >= 4 && /^ud/.test(ctx[1])) { unit = unit || ctx[1]; stage = stage || ctx[2]; }
        events.push({ at: f.Timestamp, event: f.Event, stage, unit, verdict: f.Verdict || '', iteration: f.Iteration || '', reopen: f.Reopen || '', feedback: f.Feedback || '', reviewer: f.Reviewer || '' });
      }
    }
  }
  events.sort((a, b) => a.at.localeCompare(b.at));
  const cells = {};
  for (const e of events) {
    if (!e.unit || !e.stage) continue;
    const c = (cells[e.unit + '/' + e.stage] ||= { unit: e.unit, stage: e.stage, startedAt: '', completedAt: '', lastActivityAt: '', reopens: 0, reviews: [], reopenedAt: '' });
    if (e.event === 'UNIT_COMPLETED') { c.completedAt = e.at; continue; }
    if (e.event === 'UNIT_STARTED' && !c.startedAt) c.startedAt = e.at;
    if (e.event === 'GATE_REJECTED' && e.reopen) { c.reopens++; c.reopenedAt = e.at; }
    if (e.event === 'REVIEW_COMPLETED') c.reviews.push({ at: e.at, iteration: e.iteration, verdict: e.verdict });
    c.lastActivityAt = e.at;
  }
  for (const c of Object.values(cells)) {
    c.status = c.completedAt && c.completedAt >= c.lastActivityAt ? 'done' : 'now';
  }
  const label = (e) => ({
    UNIT_STARTED: 'Etapa iniciada', UNIT_COMPLETED: 'Etapa concluída', REVIEW_REQUESTED: 'Revisão pedida',
    REVIEW_COMPLETED: `Revisão concluída: ${e.verdict}${e.iteration ? ' (iteração ' + e.iteration + ')' : ''}`,
    GATE_REJECTED: e.reopen ? 'Etapa reaberta' : 'Mudanças pedidas', GATE_APPROVED: 'Etapa aprovada',
    QUESTION_ANSWERED: 'Pergunta respondida', SUMMARY_CONFIRMATION_RECORDED: 'Resumo das respostas confirmado',
    STAGE_COMPLETED: 'Etapa concluída (geral)', STAGE_STARTED: 'Etapa iniciada (geral)',
  }[e.event]);
  const shown = events.filter((e) => e.stage && label(e));
  const recent = shown.slice(-40).reverse().map((e) => ({ at: e.at, stage: e.stage, unit: e.unit, text: label(e) }));
  // "agora": a célula com atividade mais recente; vale o que está em andamento, senão a última concluída
  const list = Object.values(cells);
  const byRecent = (a, b) => (b.lastActivityAt || b.completedAt).localeCompare(a.lastActivityAt || a.completedAt);
  const now = list.sort(byRecent)[0] || null;
  return { cells, recent, now, lastEventAt: events.length ? events[events.length - 1].at : '' };
}
const execution = readExecution();

const data = { generatedAt: new Date().toISOString(), intent, state, files, stageFiles, curated, execution };

const template = readFileSync(join(siteDir, 'viewer.html'), 'utf8');
const BS = String.fromCharCode(92);
const json = JSON.stringify(data).replace(/</g, BS + 'u003c').split(String.fromCharCode(0x2028)).join(BS + 'u2028').split(String.fromCharCode(0x2029)).join(BS + 'u2029');
const html = template.replace('/*__AIDLC_DATA__*/null', () => json);
writeFileSync(join(siteDir, 'index.html'), html, 'utf8');
const nw = execution.now;
console.log(nw ? `Agora no painel: ${nw.stage} da unidade ${nw.unit} (${nw.status === 'now' ? 'em andamento' : 'concluída em ' + nw.completedAt}).` : 'Agora no painel: sem trabalho por unidade registrado.');
console.log(`aidlc-site: ${Object.keys(files).length} arquivos, ${stages.filter((s) => s.mark === 'x').length}/${stages.filter((s) => s.exec === 'EXECUTE').length} etapas concluídas -> ${join(siteDir, 'index.html')}`);
