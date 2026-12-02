import { t } from '../i18n';

/** Labelled picture of one green and one red Candle: Open, High, Low, Close, Body, Wick. */
export function CandleAnatomy() {
  return (
    <div className="anatomy" role="img" aria-label={t('pat.anatomy.aria')}>
      <One green />
      <One green={false} />
    </div>
  );
}

function One({ green }: { green: boolean }) {
  const color = green ? 'var(--gain)' : 'var(--loss)';
  // y positions: High 20, body top 60, body bottom 140, Low 180
  const openY = green ? 140 : 60;
  const closeY = green ? 60 : 140;
  return (
    <figure style={{ margin: 0 }}>
      <svg viewBox="0 0 170 200" overflow="visible">
        <line x1={45} x2={45} y1={20} y2={180} stroke={color} strokeWidth={3} />
        <rect x={30} y={60} width={30} height={80} fill={color} rx={2} />
        <Label y={20} en="High" mr={t('pat.anatomy.high')} />
        <Label y={closeY} en="Close" mr={t('pat.anatomy.close')} />
        <Label y={openY} en="Open" mr={t('pat.anatomy.open')} />
        <Label y={180} en="Low" mr={t('pat.anatomy.low')} />
        <text x={4} y={42} className="lbl" fontSize={10}>Wick</text>
        <text x={6} y={104} className="lbl" fontSize={10} transform="rotate(-90 12 100)">Body</text>
      </svg>
      <figcaption className="small">{t(green ? 'pat.anatomy.green' : 'pat.anatomy.red')}</figcaption>
    </figure>
  );
}

function Label({ y, en, mr }: { y: number; en: string; mr: string }) {
  return (
    <g>
      <line x1={62} x2={80} y1={y} y2={y} className="lead-line" />
      <text x={83} y={y + 1} className="lbl">{en}</text>
      <text x={83} y={y + 13} className="gloss">{mr}</text>
    </g>
  );
}
