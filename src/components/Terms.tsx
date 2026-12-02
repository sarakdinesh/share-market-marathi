import { useState, type ReactNode } from 'react';
import { t } from '../i18n';
import { parseTerms } from '../content';
import type { GlossaryEntry } from '../content/types';

/** Renders text with [[Term]] markers. Terms in `introduce` are shown bold (first use); others open a popover. */
export function TermText({ text, introduce, onOpen }: { text: string; introduce?: Set<string>; onOpen: (e: GlossaryEntry) => void }) {
  return (
    <>
      {parseTerms(text).map((p, k) => {
        if (p.kind === 'text') return <span key={k}>{p.text}</span>;
        if (!p.entry) return <span key={k}>{p.text}</span>;
        if (introduce?.has(p.entry.term)) return <strong key={k} className="term-new">{p.text}</strong>;
        return (
          <button key={k} className="term-link" onClick={() => onOpen(p.entry!)}>
            {p.text}
          </button>
        );
      })}
    </>
  );
}

export function TermIntro({ e }: { e: GlossaryEntry }) {
  return (
    <aside className="term-intro">
      <div className="term-intro-head">
        <span className="term-badge">{t('lesson.newTerm')}</span>
        <b>{e.term}</b>
        <span className="muted"> · {e.mr}</span>
      </div>
      <p>{e.explain}</p>
      <p className="small"><b>{t('glossary.example')}:</b> {e.example}</p>
    </aside>
  );
}

export function TermPopover({ e, onClose }: { e: GlossaryEntry | null; onClose: () => void }) {
  if (!e) return null;
  return (
    <div className="modal-back" onClick={onClose} role="presentation">
      <div className="modal" role="dialog" aria-modal="true" aria-label={e.term} onClick={(ev) => ev.stopPropagation()}>
        <h3>{e.term}</h3>
        <p className="muted">{e.mr}</p>
        <p>{e.explain}</p>
        <p className="small"><b>{t('glossary.example')}:</b> {e.example}</p>
        <div className="row">
          <a className="btn ghost" href={`#/glossary?q=${encodeURIComponent(e.term)}`} onClick={onClose}>{t('glossary.open')}</a>
          <button className="btn primary grow" onClick={onClose}>{t('common.close')}</button>
        </div>
      </div>
    </div>
  );
}

export function useTermPopover(): [ReactNode, (e: GlossaryEntry) => void] {
  const [open, setOpen] = useState<GlossaryEntry | null>(null);
  return [<TermPopover key="pop" e={open} onClose={() => setOpen(null)} />, setOpen];
}
