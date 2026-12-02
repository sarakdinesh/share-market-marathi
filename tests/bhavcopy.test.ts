import { addDay, emptyEod, eodToDatasets, parseIndexList, parseNseIndices, parseUdiffEquity, summarize, nseEquityUrl, bseEquityUrl, nseIndexUrl } from '../src/lib/bhavcopy';
import { publishedStatus } from '../src/lib/published';
import { datasetFreshness } from '../src/lib/freshness';
import { scanAll } from '../src/lib/setups';
import { istToMs } from '../src/lib/time';
import { t } from '../src/i18n';

const HEAD = 'TradDt,BizDt,Sgmt,Src,FinInstrmTp,FinInstrmId,ISIN,TckrSymb,SctySrs,XpryDt,FininstrmActlXpryDt,StrkPric,OptnTp,FinInstrmNm,OpnPric,HghPric,LwPric,ClsPric,LastPric,PrvsClsgPric,UndrlygPric,SttlmPric,OpnIntrst,ChngInOpnIntrst,TtlTradgVol,TtlTrfVal,TtlNbOfTxsExctd,SsnId,NewBrdLotQty,Rmks,Rsvd1,Rsvd2,Rsvd3,Rsvd4';
const row = (date: string, src: string, sym: string, series: string, o: number, h: number, l: number, c: number, v: number) =>
  `${date},${date},CM,${src},STK,1,INE000000000,${sym},${series},,,,,${sym} LTD,${o},${h},${l},${c},${c},${o},,${c},,,${v},0,0,F1,1,,,,,`;
const watch = new Set(['RELIANCE', 'M&M', 'TCS']);

describe('NSE/BSE bhavcopy', () => {
  it('builds the official file URLs for a trading day', () => {
    expect(nseEquityUrl('2026-12-01')).toBe('https://nsearchives.nseindia.com/content/cm/BhavCopy_NSE_CM_0_0_0_20261201_F_0000.csv.zip');
    expect(bseEquityUrl('2026-12-01')).toBe('https://www.bseindia.com/download/BhavCopy/Equity/BhavCopy_BSE_CM_0_0_0_20261201_F_0000.CSV');
    expect(nseIndexUrl('2026-12-01')).toBe('https://nsearchives.nseindia.com/content/indices/ind_close_all_01122026.csv');
  });

  it('keeps only EQ/BE rows of watched symbols, exactly as named, and drops broken rows', () => {
    const csv = [
      HEAD,
      row('2026-12-01', 'NSE', 'RELIANCE', 'EQ', 1500, 1520, 1490, 1512.5, 900000),
      row('2026-12-01', 'NSE', 'M&M', 'EQ', 3000, 3050, 2990, 3040, 100000),
      row('2026-12-01', 'NSE', 'RELIANCE', 'GS', 1, 1, 1, 1, 1),
      row('2026-12-01', 'NSE', 'INFY', 'EQ', 1800, 1810, 1790, 1805, 5),
      row('2026-12-01', 'NSE', 'TCS', 'EQ', 4000, 3990, 3980, 4010, 5),
    ].join('\n');
    const f = parseUdiffEquity(csv, 'NSE', watch)!;
    expect(f.date).toBe('2026-12-01');
    expect([...f.rows.keys()].sort()).toEqual(['M&M', 'RELIANCE']);
    expect(f.rows.get('RELIANCE')).toEqual([1500, 1520, 1490, 1512.5, 900000]);
  });

  it('reads BSE files of the same format (any series) and NSE index closes', () => {
    const f = parseUdiffEquity([HEAD, row('2026-12-01', 'BSE', 'RELIANCE', 'A', 1501, 1519, 1491, 1511, 50000)].join('\n'), 'BSE', watch)!;
    expect(f.source).toBe('BSE');
    expect(f.rows.get('RELIANCE')?.[3]).toBe(1511);
    const idx = parseNseIndices(
      'Index Name,Index Date,Open Index Value,High Index Value,Low Index Value,Closing Index Value,Points Change,Change(%),Volume,Turnover (Rs. Cr.),P/E,P/B,Div Yield\nNifty 50,01-12-2026,26000.1,26150.2,25950.3,26120.4,100,0.4,300000000,30000,22,3.5,1.2\nNifty IT,01-12-2026,1,2,1,2,0,0,1,1,1,1,1',
    )!;
    expect(idx.date).toBe('2026-12-01');
    expect([...idx.rows.keys()]).toEqual(['NIFTY 50']);
    expect(parseIndexList('Company Name,Industry,Symbol,Series,ISIN Code\nReliance Industries Ltd.,Oil,RELIANCE,EQ,INE002A01018')).toEqual(['RELIANCE']);
  });

  it('adds days in order, replaces a re-fetched day, and keeps only the last N sessions', () => {
    let eod = emptyEod();
    const day = (d: string, c: number) => ({ date: d, source: 'NSE' as const, rows: new Map([['RELIANCE', [c, c + 5, c - 5, c + 1, 10] as [number, number, number, number, number]]]) });
    eod = addDay(eod, day('2026-11-28', 100), null, '2026-11-28', 2);
    eod = addDay(eod, day('2026-12-01', 110), null, '2026-12-01', 2);
    eod = addDay(eod, day('2026-12-01', 111), null, '2026-12-01', 2);
    eod = addDay(eod, day('2026-12-02', 120), null, '2026-12-02', 2);
    expect(eod.days.map((d) => d.date)).toEqual(['2026-12-01', '2026-12-02']);
    expect(eod.equities.RELIANCE.map((r) => r[0])).toEqual(['2026-12-01', '2026-12-02']);
    expect(eod.equities.RELIANCE[0][4]).toBe(112);
    const ds = eodToDatasets({ ...eod, updatedAt: 1 })[0];
    expect(ds).toMatchObject({ id: 'RELIANCE|1d', symbol: 'RELIANCE', segment: 'EQ', interval: '1d', source: 'NSE Bhavcopy' });
    expect(ds.bars[1].ts).toBe(istToMs(2026, 12, 2));
  });
});

describe('published data status (Marathi)', () => {
  const summary = { lastDate: '2026-12-01', lastSource: 'NSE' as const, updatedAt: istToMs(2026, 12, 1, 18, 20), stocks: 50, indices: 2, sessions: 250, holidays: [] as string[] };

  it('is current the evening it was published, and says when today’s file normally comes', () => {
    expect(publishedStatus(summary, istToMs(2026, 12, 1, 19)).tone).toBe('ok');
    const s = publishedStatus(summary, istToMs(2026, 12, 2, 16));
    expect(s.tone).toBe('info');
    expect(s.msgs.map((m) => t(m.key, m.params)).join(' ')).toContain('18:00 ते 21:00');
    expect(t(s.msgs[0].key, s.msgs[0].params)).toBe('1 डिसेंबर 2026 पर्यंतचा दैनिक डेटा: NIFTY 50 आणि NIFTY Next 50 मधील 50 शेअर्स, शेवटची 250 सत्रे.');
  });

  it('warns when sessions are missing, but not for exchange holidays', () => {
    const late = publishedStatus(summary, istToMs(2026, 12, 3, 22));
    expect(late.tone).toBe('warn');
    expect(t(late.msgs[1].key, late.msgs[1].params)).toContain('2 सत्रे मागे');
    expect(publishedStatus({ ...summary, holidays: ['2026-12-02', '2026-12-03'] }, istToMs(2026, 12, 3, 22)).tone).toBe('ok');
  });

  it('does not mark published data stale before the evening file, and skips holidays', () => {
    const bars = [{ ts: istToMs(2026, 12, 1), open: 1, high: 2, low: 1, close: 2 }];
    const d = { id: 'X|1d', symbol: 'X', segment: 'EQ' as const, interval: '1d' as const, bars, source: 'NSE Bhavcopy', headers: [], importedAt: 0 };
    expect(datasetFreshness(d, istToMs(2026, 12, 2, 17)).stale).toBe(false);
    expect(datasetFreshness({ ...d, source: 'my.csv' }, istToMs(2026, 12, 2, 17)).stale).toBe(true);
    expect(datasetFreshness(d, istToMs(2026, 12, 2, 22)).stale).toBe(true);
    expect(datasetFreshness({ ...d, holidays: ['2026-12-02'] }, istToMs(2026, 12, 2, 22)).stale).toBe(false);
  });

  it('runs the daily setups on published stocks without a "needs 15-minute data" card for each', () => {
    const bars = Array.from({ length: 60 }, (_, i) => {
      const day = new Date(Date.UTC(2026, 8, 1) + i * 86400000);
      const c = 100 + i;
      return { ts: istToMs(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate()), open: c - 1, high: c + 1, low: c - 2, close: c, volume: 1000 };
    });
    const d = { id: 'RELIANCE|1d', symbol: 'RELIANCE', segment: 'EQ' as const, interval: '1d' as const, bars, source: 'NSE Bhavcopy', headers: [], importedAt: 0 };
    const res = scanAll({ datasets: [d], chains: [] }, { now: bars[59].ts + 20 * 3600000 });
    expect(res.some((r) => r.rule === 'pdhBreakout')).toBe(false);
    expect(res.some((r) => r.symbol === 'RELIANCE')).toBe(true);
    expect(summarize(emptyEod())).toBeNull();
  });
});
