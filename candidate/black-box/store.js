// /**
//  * PROJECT ATLAS — Engineering Black Box Scaffold (Level 2)
//  *
//  * Optional JavaScript starter module. In Level 2, you may implement this file OR
//  * use any language/format you prefer (e.g., handover.json, handover.md, Python CLI, SQLite)
//  * inside `candidate/black-box/`.
//  */

// export const BLACK_BOX_STATUS = {
//   implemented: false,
//   message: 'Level 2 Black Box handover is not yet implemented.',
// };

// /**
//  * Save a contextual engineering record.
//  * @param {object} _entry
//  */
// export async function saveEntry(_entry) {
//   return { ok: false, implemented: false, message: BLACK_BOX_STATUS.message };
// }

// /**
//  * List stored engineering context entries.
//  */
// export async function listEntries() {
//   return { ok: false, implemented: false, entries: [], message: BLACK_BOX_STATUS.message };
// }

// /**
//  * Query relevant context entries for a problem, file, or scenario.
//  * @param {object} _query
//  */
// export async function queryEntries(_query = {}) {
//   return { ok: false, implemented: false, entries: [], message: BLACK_BOX_STATUS.message };
// }

// /**
//  * Generate a concise shift-handover summary for a fresh engineering / AI agent session.
//  */
// export async function exportHandover() {
//   return { ok: false, implemented: false, summary: null, message: BLACK_BOX_STATUS.message };
// }

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const handoverPath = path.join(dir, 'handover.json');
const entriesPath = path.join(dir, 'entries.json');

export const BLACK_BOX_STATUS = {
  implemented: true,
  message: 'Black Box reads handover.json and persists new entries to entries.json.',
};

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function loadAll() {
  const h = readJson(handoverPath, {});
  const verified = (h.verified || []).map((e) => ({ ...e, type: 'verified' }));
  const falseClaims = (h.outdated_or_false || []).map((e) => ({ ...e, type: 'outdated_or_false' }));
  const saved = readJson(entriesPath, []);
  return { handover: h, entries: [...verified, ...falseClaims, ...saved] };
}

/** Save a contextual engineering record (persisted to entries.json). */
export async function saveEntry(entry) {
  const saved = readJson(entriesPath, []);
  const record = {
    id: `N${saved.length + 1}`,
    type: 'note',
    savedAt: new Date().toISOString(),
    ...entry,
  };
  saved.push(record);
  fs.writeFileSync(entriesPath, JSON.stringify(saved, null, 2));
  return { ok: true, implemented: true, entry: record };
}

/** List all stored entries (verified, outdated/false, and saved notes). */
export async function listEntries() {
  const { entries } = loadAll();
  return { ok: true, implemented: true, entries };
}

/** Query by free text, type ('verified' | 'outdated_or_false' | 'note'), or file/record name. */
export async function queryEntries(query = {}) {
  const { entries } = loadAll();
  const text = (query.text || query.problem || query.file || query.scenario || '').toLowerCase();
  const matches = entries.filter((e) => {
    if (query.type && e.type !== query.type) return false;
    return !text || JSON.stringify(e).toLowerCase().includes(text);
  });
  return { ok: true, implemented: true, entries: matches };
}

/** Concise handover for a fresh engineer or AI session. */
export async function exportHandover() {
  const { handover, entries } = loadAll();
  const lines = [];
  lines.push(`SHIFT HANDOVER (updated ${handover.updated || 'unknown'})`);
  lines.push(handover.summary || '');
  lines.push('\nVERIFIED FACTS:');
  for (const e of entries.filter((x) => x.type === 'verified')) lines.push(`- [${e.id}] ${e.claim} (${e.evidence})`);
  lines.push('\nDO NOT TRUST (outdated / false):');
  for (const e of entries.filter((x) => x.type === 'outdated_or_false')) lines.push(`- [${e.id}] ${e.claim} -> ${e.why} (${e.source})`);
  lines.push('\nWORKCELL CHANGES: ' + (handover.workcell_changes || []).join('; '));
  lines.push('\nKEY FILES: ' + (handover.key_files || []).join(', '));
  lines.push('\nNEXT ACTIONS:');
  for (const a of handover.next_actions || []) lines.push(`- ${a}`);
  const notes = entries.filter((x) => x.type === 'note');
  if (notes.length) {
    lines.push('\nSAVED NOTES:');
    for (const n of notes) lines.push(`- [${n.id}] ${n.text || JSON.stringify(n)}`);
  }
  return { ok: true, implemented: true, summary: lines.join('\n') };
}

// Command-line use: node candidate/black-box/store.js export|list|query <text>|save <text>
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === 'export') console.log((await exportHandover()).summary);
  else if (cmd === 'list') console.log(JSON.stringify((await listEntries()).entries, null, 2));
  else if (cmd === 'query') console.log(JSON.stringify((await queryEntries({ text: rest.join(' ') })).entries, null, 2));
  else if (cmd === 'save') console.log(JSON.stringify(await saveEntry({ text: rest.join(' ') }), null, 2));
  else console.log('Usage: node candidate/black-box/store.js export | list | query <text> | save <text>');
}