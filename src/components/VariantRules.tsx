import { t } from '../i18n';
import type { Variant } from '../lib/lab';

/** The rule a Lab variant stands for, one plain line per part. */
export function VariantRules({ v }: { v: Variant }) {
  return (
    <ul className="read">
      {v.volume && <li>{t('lab.v.volume')}</li>}
      {v.rs && <li>{t(`lab.v.rs.${v.side}`)}</li>}
      {v.market && <li>{t(`lab.v.market.${v.side}`)}</li>}
      <li>{t('lab.v.stop', { m: v.stop })}</li>
      <li>{t('lab.v.target', { r: v.r })}</li>
      <li>{t('lab.v.hold', { n: v.hold })}</li>
    </ul>
  );
}
