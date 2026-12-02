import type { ReactNode } from 'react';
import { t, type MessageKey } from '../i18n';
import type { Status } from '../lib/setups';
import { Icon } from './Icon';

export function PageHeader({ title, sub, back }: { title: string; sub?: string; back?: string }) {
  return (
    <div className="page-head">
      {back && (
        <a href={back} className="back" aria-label={t('common.back')}>
          <Icon name="back" />
        </a>
      )}
      <div>
        <h1>{title}</h1>
        {sub && <p className="sub">{sub}</p>}
      </div>
    </div>
  );
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'error' | 'ok'; children: ReactNode }) {
  const icon = tone === 'ok' ? 'check' : tone === 'info' ? 'info' : 'alert';
  return (
    <div className={`notice ${tone}`} role={tone === 'error' ? 'alert' : undefined}>
      <Icon name={icon} />
      <div>{children}</div>
    </div>
  );
}

const statusKey: Record<Status, MessageKey> = {
  matched: 'status.matched',
  watch: 'status.watch',
  invalidated: 'status.invalidated',
  needsData: 'status.needsData',
};

export function StatusBadge({ s }: { s: Status }) {
  return <span className={`badge st-${s}`}>{t(statusKey[s])}</span>;
}

export function Stat({ label, value, tone }: { label: string; value: string; tone?: 'gain' | 'loss' }) {
  return (
    <div className="stat">
      <div className="stat-label">{label}</div>
      <div className={`stat-value ${tone ?? ''}`}>{value}</div>
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

export function NumInput({ value, onChange, step = 'any', min }: { value: number; onChange: (n: number) => void; step?: string; min?: number }) {
  return (
    <input
      type="number"
      inputMode="decimal"
      value={Number.isFinite(value) ? value : ''}
      step={step}
      min={min}
      onChange={(e) => onChange(e.target.value === '' ? NaN : Number(e.target.value))}
    />
  );
}
