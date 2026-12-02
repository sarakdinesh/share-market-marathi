/**
 * Backup and restore: everything this app keeps in the phone's browser (practice and real trades, settings,
 * strategies, lesson progress) as one JSON file the user can save to Drive or WhatsApp and restore later.
 * Market data is not included: it downloads again by itself.
 */
export interface Backup {
  app: 'share-market-shala';
  v: 1;
  at: number;
  data: Record<string, unknown>;
}

const PREFIX = 'smm.';

export function makeBackup(storage: Storage, now = Date.now()): Backup {
  const data: Record<string, unknown> = {};
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (!k || !k.startsWith(PREFIX) || k === 'smm.eodSummary' || k === 'smm.labCache') continue;
    try {
      data[k] = JSON.parse(storage.getItem(k) ?? 'null');
    } catch {
      /* skip unreadable values */
    }
  }
  return { app: 'share-market-shala', v: 1, at: now, data };
}

export type RestoreError = 'restore.err.json' | 'restore.err.app';

/** Checks the file and returns what it would restore, without writing anything. */
export function readBackup(text: string): { ok: true; backup: Backup; trades: number } | { ok: false; error: RestoreError } {
  let j: unknown;
  try {
    j = JSON.parse(text);
  } catch {
    return { ok: false, error: 'restore.err.json' };
  }
  const b = j as Backup;
  if (!b || b.app !== 'share-market-shala' || b.v !== 1 || typeof b.data !== 'object' || b.data == null) return { ok: false, error: 'restore.err.app' };
  for (const k of Object.keys(b.data)) if (!k.startsWith(PREFIX)) return { ok: false, error: 'restore.err.app' };
  const journal = b.data['smm.journal'];
  return { ok: true, backup: b, trades: Array.isArray(journal) ? journal.length : 0 };
}

export function applyBackup(storage: Storage, b: Backup): void {
  for (const [k, v] of Object.entries(b.data)) storage.setItem(k, JSON.stringify(v));
}

export function backupFileName(now = Date.now()): string {
  const d = new Date(now + 5.5 * 3600000).toISOString().slice(0, 10);
  return `share-bazar-shala-backup-${d}.json`;
}
