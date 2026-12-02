import { useRef, useState } from 'react';
import { fmtDate, fmtDateTime, fmtNum, t, type MessageKey } from '../i18n';
import { useStore } from '../store';
import { importFiles, type FileReport, type InputFile } from '../lib/importer';
import type { MarketData } from '../lib/types';
import { datasetFreshness, chainFreshness } from '../lib/freshness';
import { buildSampleZip, buildSampleZipBuffer } from '../data/sample';
import { Notice, PageHeader } from '../components/ui';
import { PublishedCard } from '../components/PublishedCard';
import { Icon } from '../components/Icon';
import { M } from '../components/Msg';

export async function loadSampleData(add: (d: MarketData) => Promise<void>): Promise<FileReport[]> {
  const buf = await buildSampleZipBuffer();
  const file: InputFile = {
    name: 'namuna-data.zip',
    size: buf.byteLength,
    text: async () => '',
    arrayBuffer: async () => buf,
  };
  const res = await importFiles([file]);
  await add({ datasets: res.datasets, chains: res.chains });
  return res.reports;
}

const intervalKey = (i: string): MessageKey => (i === '1d' ? 'interval.1d' : i === 'other' ? 'interval.other' : 'interval.min');

export function ImportPage() {
  const store = useStore();
  const [reports, setReports] = useState<FileReport[]>([]);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const run = async (files: File[]) => {
    if (!files.length) return;
    setBusy(true);
    try {
      const res = await importFiles(files);
      setReports(res.reports);
      if (res.datasets.length || res.chains.length) await store.addData({ datasets: res.datasets, chains: res.chains });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  const sample = async () => {
    setBusy(true);
    setReports(await loadSampleData(store.addData));
    setBusy(false);
  };

  const download = async () => {
    const blob = await buildSampleZip();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'namuna-data.zip';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  const { datasets, chains } = store.data;
  const eodOnly = datasets.length > 0 && datasets.every((d) => d.interval === '1d');

  return (
    <div className="page">
      <PageHeader title={t('import.title')} sub={t('import.sub')} back="#/more" />
      <PublishedCard details />

      <section className="card">
        <h2>{t('import.how.title')}</h2>
        <ol className="steps">
          <li>{t('import.how.1')}</li>
          <li>{t('import.how.2')}</li>
          <li>{t('import.how.3')}</li>
        </ol>
        <div
          className={`dropzone ${drag ? 'drag' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            run([...e.dataTransfer.files]);
          }}
        >
          <Icon name="upload" size={28} />
          <p>{t('import.drop')}</p>
          <button className="btn primary" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? t('import.busy') : t('import.choose')}
          </button>
          <input
            ref={input}
            type="file"
            accept=".csv,.zip,text/csv,application/zip"
            multiple
            hidden
            data-testid="file-input"
            onChange={(e) => run([...(e.target.files ?? [])])}
          />
        </div>
        <div className="row wrap">
          <button className="btn" disabled={busy} onClick={sample}>{t('import.loadSample')}</button>
          <button className="btn ghost" onClick={download}><Icon name="download" />{t('import.downloadSample')}</button>
        </div>
      </section>

      {reports.length > 0 && (
        <section className="card" aria-live="polite">
          <h2>{t('import.result.title')}</h2>
          {reports.map((r, k) => (
            <div key={k} className="report">
              <div className="report-head">
                <Icon name={r.ok ? 'check' : 'x'} />
                <b className="mono">{r.file}</b>
              </div>
              {r.ok && <p className="ok-text">{t('import.result.ok', { n: r.imported })}</p>}
              {r.datasets.map((d, j) => (
                <p key={j} className="small">
                  {t('import.result.dataset', { symbol: d.symbol, interval: t(intervalKey(d.interval), { n: parseInt(d.interval) || 0 }), bars: d.bars, from: d.from, to: d.to })}
                </p>
              ))}
              {r.chains.map((c, j) => (
                <p key={j} className="small">{t('import.result.chain', { symbol: c.underlying, n: c.quotes, ts: c.date })}</p>
              ))}
              {r.errors.map((m, j) => (
                <Notice key={j} tone="error"><M m={m} /></Notice>
              ))}
              {r.warnings.map((m, j) => (
                <Notice key={j} tone="warn"><M m={m} /></Notice>
              ))}
            </div>
          ))}
        </section>
      )}

      <section className="card">
        <h2>{t('import.loaded.title')}</h2>
        {datasets.length === 0 && chains.length === 0 && <p className="muted">{t('import.loaded.none')}</p>}
        {eodOnly && <Notice tone="warn">{t('setup.data.eodOnly')}</Notice>}
        <ul className="ds-list">
          {datasets.map((d) => {
            const f = datasetFreshness(d, store.now);
            return (
              <li key={d.id}>
                <div className="grow">
                  <b className="mono">{d.symbol}</b> <span className="chip">{t(`segment.${d.segment}`)}</span>{' '}
                  <span className="chip">{t(intervalKey(d.interval), { n: parseInt(d.interval) || 0 })}</span>
                  <div className="small muted">
                    {t('import.loaded.range', { n: d.bars.length, from: d.bars[0].ts, to: f.lastTs })}
                    {d.interval !== '1d' && ` · ${fmtDateTime(f.lastTs)}`}
                  </div>
                  <div className="small muted mono">{t('import.loaded.headers', { headers: d.headers.join(', ') })}</div>
                  {f.msg && <div className="small warn-text"><M m={f.msg} /></div>}
                </div>
                <button className="icon-btn" aria-label={t('import.delete', { symbol: d.symbol })} onClick={() => store.removeDataset(d.id)}>
                  <Icon name="trash" />
                </button>
              </li>
            );
          })}
          {chains.map((c) => {
            const f = chainFreshness(c, store.now);
            return (
              <li key={c.id}>
                <div className="grow">
                  <b className="mono">{c.underlying}</b> <span className="chip">Options</span>
                  <div className="small muted">{t('import.loaded.chain', { n: fmtNum(c.quotes.length, 0), ts: fmtDate(f.lastTs) })}</div>
                  {f.msg && <div className="small warn-text"><M m={f.msg} /></div>}
                </div>
                <button className="icon-btn" aria-label={t('import.delete', { symbol: c.underlying })} onClick={() => store.removeDataset(c.id)}>
                  <Icon name="trash" />
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card">
        <h2>{t('import.format.title')}</h2>
        <p>{t('import.format.body')}</p>
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr><th>{t('import.format.col')}</th><th>{t('import.format.need')}</th><th>{t('import.format.meaning')}</th></tr>
            </thead>
            <tbody>
              {(['date', 'symbol', 'open', 'high', 'low', 'close', 'volume', 'oi', 'instrument_type', 'strike', 'expiry', 'bid', 'ask'] as const).map((c) => (
                <tr key={c}>
                  <td className="mono">{c}</td>
                  <td>{t(`import.format.${c}.need`)}</td>
                  <td>{t(`import.format.${c}.desc`)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small muted">{t('import.format.tz')}</p>
        <pre className="code">{`date,open,high,low,close,volume
2026-12-01 09:15:00,505.10,507.80,504.60,507.20,48210
2026-12-01 09:30:00,507.20,509.00,506.90,508.45,36120`}</pre>
      </section>
    </div>
  );
}
