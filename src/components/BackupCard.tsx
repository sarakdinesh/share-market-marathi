import { useRef, useState } from 'react';
import { t, type MessageKey } from '../i18n';
import { Notice } from './ui';
import { applyBackup, backupFileName, makeBackup, readBackup, type Backup } from '../lib/backup';

/** Save everything the app keeps on this phone to a file, and bring it back on another phone. */
export function BackupCard() {
  const file = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ b: Backup; n: number } | null>(null);
  const [err, setErr] = useState<MessageKey | null>(null);
  const [done, setDone] = useState(false);

  const download = () => {
    const b = makeBackup(localStorage);
    const url = URL.createObjectURL(new Blob([JSON.stringify(b)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = backupFileName();
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setDone(true);
  };

  const pick = async (f: File | undefined) => {
    setErr(null);
    setPending(null);
    if (!f) return;
    const r = readBackup(await f.text());
    if (!r.ok) setErr(r.error);
    else setPending({ b: r.backup, n: r.trades });
  };

  return (
    <section className="card">
      <h2>{t('bk.title')}</h2>
      <p className="small">{t('bk.body')}</p>
      <div className="row wrap">
        <button className="btn primary" onClick={download}>{t('bk.download')}</button>
        <button className="btn ghost" onClick={() => file.current?.click()}>{t('bk.restore')}</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => pick(e.target.files?.[0])} aria-label={t('bk.restore')} />
      </div>
      {done && <Notice tone="ok">{t('bk.done')}</Notice>}
      {err && <Notice tone="error">{t(err)}</Notice>}
      {pending && (
        <>
          <Notice tone="warn">{t('bk.confirm', { n: pending.n })}</Notice>
          <div className="row">
            <button className="btn ghost" onClick={() => setPending(null)}>{t('common.cancel')}</button>
            <button
              className="btn danger grow"
              onClick={() => {
                applyBackup(localStorage, pending.b);
                location.reload();
              }}
            >
              {t('bk.confirm.yes')}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
