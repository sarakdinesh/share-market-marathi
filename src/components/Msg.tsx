import { t } from '../i18n';
import type { Msg } from '../lib/types';

export function M({ m }: { m: Msg }) {
  return <>{t(m.key, m.params)}</>;
}

export const tm = (m: Msg) => t(m.key, m.params);
