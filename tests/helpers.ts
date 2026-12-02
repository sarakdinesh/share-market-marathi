import { buildSampleFiles } from '../src/data/sample';
import { parseCsv } from '../src/lib/importer';
import type { MarketData } from '../src/lib/types';
import { istToMs } from '../src/lib/time';

export const NOW = istToMs(2026, 12, 2, 18, 0); // Wednesday evening IST

export function sampleData(now = NOW): MarketData {
  const { files } = buildSampleFiles(now);
  const data: MarketData = { datasets: [], chains: [] };
  for (const f of files) {
    const r = parseCsv(f.text, f.name, now);
    if (r.reports[0].errors.length) throw new Error(JSON.stringify(r.reports[0].errors));
    data.datasets.push(...r.datasets);
    data.chains.push(...r.chains);
  }
  return data;
}
