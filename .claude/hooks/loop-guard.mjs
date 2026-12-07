#!/usr/bin/env node
// =====================================================================
//  Papo Potiguar — strażnik pętli (hook PreToolUse dla Bash w Claude Code)
//
//  Blokuje (exit 2 = polecenie NIE wykona się, Claude dostaje powód):
//   1. to samo polecenie >= 5 razy w ostatnich 12 poleceniach (pętla),
//   2. > 20 wypchnięć `git push` w jednej sesji (każdy push na main = deploy),
//   3. > 3 ręczne uruchomienia workflow (`gh workflow run`) w sesji,
//   4. > 6 uruchomień skryptu nagrań ElevenLabs w sesji,
//   5. > 400 poleceń Bash w jednej sesji (zabezpieczenie ogólne).
//  Po blokadzie Claude ma się zatrzymać i zapytać Radka. Licznik resetuje
//  nowa sesja. Nie usuwać i nie obchodzić — decyzja Radka (BUDZET.md).
// =====================================================================
import fs from 'node:fs';
import path from 'node:path';

const LIMITS = { repeatWindow: 12, repeatMax: 5, push: 20, workflowRun: 3, audio: 6, total: 400 };

function block(reason) {
  process.stderr.write(
    `ZABLOKOWANE przez strażnika pętli (.claude/hooks/loop-guard.mjs): ${reason}\n` +
    `Zatrzymaj się. Opisz Radkowi, co się dzieje, i zapytaj, jak dalej. Nie próbuj obejść blokady.\n`
  );
  process.exit(2);
}

let raw = '';
process.stdin.on('data', (d) => (raw += d));
process.stdin.on('end', () => {
  let input = {};
  try { input = JSON.parse(raw || '{}'); } catch { process.exit(0); }
  if (input.tool_name && input.tool_name !== 'Bash') process.exit(0);
  const cmd = String(input.tool_input?.command || '').trim();
  if (!cmd) process.exit(0);

  const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
  const dir = path.join(root, '.budget');
  const session = String(input.session_id || 'brak').replace(/[^a-zA-Z0-9_-]/g, '');
  const file = path.join(dir, `loop-guard-${session}.json`);

  let st = { recent: [], push: 0, workflowRun: 0, audio: 0, total: 0 };
  try { st = { ...st, ...JSON.parse(fs.readFileSync(file, 'utf8')) }; } catch {}

  const norm = cmd.replace(/\s+/g, ' ');
  const isPush = /(^|[;&|]\s*)git\s+push\b/.test(norm);
  const isWf = /\bgh\s+workflow\s+run\b/.test(norm);
  const isAudio = /generate-audio\.mjs/.test(norm) && !/--dry-run/.test(norm) && !/--check/.test(norm);

  const repeats = st.recent.slice(-(LIMITS.repeatWindow - 1)).filter((c) => c === norm).length + 1;
  if (repeats >= LIMITS.repeatMax) block(`to samo polecenie ${repeats}× w ostatnich ${LIMITS.repeatWindow} poleceniach: „${norm.slice(0, 120)}”`);
  if (isPush && st.push + 1 > LIMITS.push) block(`limit ${LIMITS.push} × git push w tej sesji (każdy push na main = deploy).`);
  if (isWf && st.workflowRun + 1 > LIMITS.workflowRun) block(`limit ${LIMITS.workflowRun} ręcznych uruchomień workflow w tej sesji.`);
  if (isAudio && st.audio + 1 > LIMITS.audio) block(`limit ${LIMITS.audio} uruchomień skryptu nagrań w tej sesji.`);
  if (st.total + 1 > LIMITS.total) block(`limit ${LIMITS.total} poleceń w jednej sesji — czas na przerwę i podsumowanie.`);

  st.recent = [...st.recent, norm].slice(-LIMITS.repeatWindow);
  st.total += 1;
  if (isPush) st.push += 1;
  if (isWf) st.workflowRun += 1;
  if (isAudio) st.audio += 1;
  try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file, JSON.stringify(st)); } catch {}
  process.exit(0);
});
