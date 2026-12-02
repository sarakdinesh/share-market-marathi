import JSZip from 'jszip';
import { detectInterval, importFiles, parseCsv, symbolFromFileName, type InputFile } from '../src/lib/importer';
import { istDayKey, istHHMM, istToMs, parseDateTime } from '../src/lib/time';
import { t } from '../src/i18n';

const fileOf = (name: string, content: string | ArrayBuffer): InputFile => ({
  name,
  size: typeof content === 'string' ? content.length : content.byteLength,
  text: async () => (typeof content === 'string' ? content : ''),
  arrayBuffer: async () => (typeof content === 'string' ? new TextEncoder().encode(content).buffer : content),
});

describe('date parsing (IST)', () => {
  it('reads plain times as IST and honours explicit offsets', () => {
    expect(parseDateTime('2026-12-01 09:15:00')).toBe(istToMs(2026, 12, 1, 9, 15));
    expect(parseDateTime('2026-12-01T09:15:00+0530')).toBe(istToMs(2026, 12, 1, 9, 15));
    expect(parseDateTime('2026-12-01T03:45:00Z')).toBe(istToMs(2026, 12, 1, 9, 15));
    expect(parseDateTime('01-12-2026')).toBe(istToMs(2026, 12, 1));
    expect(parseDateTime('01-Dec-2026')).toBe(istToMs(2026, 12, 1));
    expect(parseDateTime('2026-02-30')).toBeNull();
    expect(parseDateTime('kal')).toBeNull();
    expect(istHHMM(istToMs(2026, 12, 1, 9, 15))).toBe('09:15');
    expect(istDayKey(istToMs(2026, 12, 1, 0, 30))).toBe('2026-12-01');
  });
});

describe('CSV import', () => {
  const csv = `date,open,high,low,close,volume
2026-12-01 09:15:00,505.10,507.80,504.60,507.20,48210
2026-12-01 09:30:00,507.20,509.00,506.90,508.45,36120
2026-12-01 09:45:00,508.45,509.40,507.70,508.00,30110
`;
  it('imports a Kite-style 15 minute file and keeps the symbol and headers as supplied', () => {
    const r = parseCsv(csv, 'Reliance_15minute.csv');
    expect(r.reports[0].ok).toBe(true);
    expect(r.datasets[0].symbol).toBe('Reliance');
    expect(r.datasets[0].interval).toBe('15m');
    expect(r.datasets[0].headers).toEqual(['date', 'open', 'high', 'low', 'close', 'volume']);
    expect(r.datasets[0].bars[0]).toMatchObject({ open: 505.1, close: 507.2, volume: 48210 });
  });

  it('reports missing columns in Marathi with the supplied header names', () => {
    const r = parseCsv('Date,Open,Close\n2026-12-01,1,2\n', 'X_day.csv');
    expect(r.reports[0].ok).toBe(false);
    const m = r.reports[0].errors[0];
    expect(m.key).toBe('import.err.missingColumns');
    expect(t(m.key, m.params)).toContain('high, low');
    expect(t(m.key, m.params)).toContain('Date, Open, Close');
  });

  it('skips bad rows with row-level Marathi messages and rejects mostly-bad files', () => {
    const some = parseCsv(csv + '2026-12-01 10:00:00,abc,1,1,1,1\n', 'A_15minute.csv');
    expect(some.reports[0].ok).toBe(true);
    expect(some.reports[0].warnings.map((w) => w.key)).toContain('import.warn.skippedRows');
    const bad = some.reports[0].warnings.find((w) => w.key === 'import.err.badNumber')!;
    expect(t(bad.key, bad.params)).toBe('ओळ 5: "open" मधील "abc" हा योग्य आकडा नाही.');

    const most = parseCsv('date,open,high,low,close\nx,1,1,1,1\ny,1,1,1,1\n2026-12-01,10,9,8,9\n', 'B.csv');
    expect(most.reports[0].ok).toBe(false);
    expect(most.reports[0].errors[0].key).toBe('import.err.tooManyBad');

    const ohlc = parseCsv('date,open,high,low,close\n2026-12-01,10,9,8,9\n2026-12-02,10,11,9,10\n2026-12-03,10,11,9,10\n', 'C.csv');
    expect(ohlc.reports[0].warnings.some((w) => w.key === 'import.err.ohlc')).toBe(true);
  });

  it('sorts, de-duplicates and warns about missing volume', () => {
    const r = parseCsv('date,open,high,low,close\n2026-12-02,2,2,2,2\n2026-12-01,1,1,1,1\n2026-12-01,1,1.5,1,1.5\n', 'D.csv');
    expect(r.datasets[0].bars.map((b) => b.close)).toEqual([1.5, 2]);
    expect(r.reports[0].warnings.map((w) => w.key)).toEqual(['import.warn.sorted', 'import.warn.duplicates', 'import.warn.noVolume']);
  });

  it('parses an option chain with Bid/Ask', () => {
    const r = parseCsv(
      'date,tradingsymbol,underlying,expiry,strike,instrument_type,close,bid,ask\n2026-12-02 15:30:00,X26DEC24000CE,X,2026-12-10,24000,CE,120.5,120,121\n',
      'X_options.csv',
    );
    expect(r.chains[0].quotes[0]).toMatchObject({ underlying: 'X', strike: 24000, type: 'CE', premium: 120.5, bid: 120, ask: 121 });
  });

  it('imports CSVs from inside a ZIP and rejects unsupported files', async () => {
    const zip = new JSZip();
    zip.file('data/TCS_day.csv', 'date,open,high,low,close,volume\n2026-12-01,1,2,0.5,1.5,10\n2026-12-02,1.5,2,1,1.8,12\n');
    zip.file('__MACOSX/._TCS_day.csv', 'junk');
    const buf = await zip.generateAsync({ type: 'arraybuffer' });
    const r = await importFiles([fileOf('my.zip', buf), fileOf('notes.txt', 'hello')]);
    expect(r.datasets.map((d) => d.symbol)).toEqual(['TCS']);
    expect(r.reports.find((x) => x.file === 'notes.txt')!.errors[0].key).toBe('import.err.unsupported');
    const empty = await importFiles([fileOf('e.zip', await new JSZip().generateAsync({ type: 'arraybuffer' }))]);
    expect(empty.reports[0].errors[0].key).toBe('import.err.zipEmpty');
  });

  it('derives symbol from nested ZIP paths and detects daily data', () => {
    expect(symbolFromFileName('a.zip › x/INFY_day.csv')).toBe('INFY');
    expect(detectInterval([{ ts: istToMs(2026, 12, 1), open: 1, high: 1, low: 1, close: 1 }, { ts: istToMs(2026, 12, 2), open: 1, high: 1, low: 1, close: 1 }])).toBe('1d');
  });
});
