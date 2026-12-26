'use client';

import { useState } from 'react';
import Link from 'next/link';
import { submissionCopy } from '../messages/submissions';
import type { Locale, TaxonomyItem } from '../lib/discovery/types';

function useIdempotency() {
  const [key] = useState(() => `${Date.now()}-${Math.random().toString(36).slice(2)}`);
  return key;
}

export function SuggestForm({ locale, taxonomy }: { locale: Locale; taxonomy: TaxonomyItem[] }) {
  const text = submissionCopy[locale];
  const key = useIdempotency();
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [type, setType] = useState('');
  const [categories, setCategories] = useState<string[]>([]);
  const [languages, setLanguages] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [state, setState] = useState<'form' | 'sending' | 'accepted' | 'error'>('form');
  const [error, setError] = useState('');
  const toggle = (list: string[], set: (v: string[]) => void, id: string) => set(list.includes(id) ? list.filter(v => v !== id) : [...list, id]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    if (!name.trim() || !url.trim() || !type || !categories.length || !languages.length) { setError(text.required); return; }
    setState('sending');
    try {
      const response = await fetch('/api/suggestions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idempotencyKey: key, name, url, type, categories, languages, comment }) });
      if (response.status === 422) { setError(text.invalidUrl); setState('form'); return; }
      if (response.status === 409) { setState('accepted'); return; }
      if (!response.ok) { setState('error'); return; }
      setState('accepted');
    } catch { setState('error'); }
  }

  if (state === 'accepted') return <main className="guest-main"><section className="state-card" role="status"><h1>{text.accepted}</h1><Link className="text-button" href={`/${locale}/suggest`}>{text.again}</Link><Link className="text-button" href={`/${locale}`}>{text.home}</Link></section></main>;

  return <main className="guest-main">
    <form className="intake" onSubmit={submit} noValidate>
      <h1 className="intake-heading">{text.suggestTitle}</h1>
      <p>{text.suggestIntro}</p>
      <div className="field"><label htmlFor="s-name">{text.name}</label><input id="s-name" value={name} onChange={event => setName(event.target.value)} required maxLength={150} /></div>
      <div className="field"><label htmlFor="s-url">{text.url}</label><input id="s-url" type="url" value={url} onChange={event => setUrl(event.target.value)} placeholder="https://" required /></div>
      <div className="field"><label htmlFor="s-type">{text.type}</label>
        <select id="s-type" value={type} onChange={event => setType(event.target.value)} required>
          <option value="">—</option>
          {taxonomy.filter(t => t.kind === 'type').map(item => <option key={item.id} value={item.id}>{item.labels[locale]}</option>)}
        </select>
      </div>
      <fieldset><legend>{text.categories}</legend><div className="chip-grid">
        {taxonomy.filter(t => t.kind === 'category').map(item => <button key={item.id} type="button" className="chip" aria-pressed={categories.includes(item.id)} onClick={() => toggle(categories, setCategories, item.id)}>{item.labels[locale]}</button>)}
      </div></fieldset>
      <fieldset><legend>{text.languages}</legend><div className="chip-grid">
        {taxonomy.filter(t => t.kind === 'language').map(item => <button key={item.id} type="button" className="chip" aria-pressed={languages.includes(item.id)} onClick={() => toggle(languages, setLanguages, item.id)}>{item.labels[locale]}</button>)}
      </div></fieldset>
      <div className="field"><label htmlFor="s-comment">{text.comment}</label><textarea id="s-comment" value={comment} maxLength={1000} onChange={event => setComment(event.target.value)} rows={3} /></div>
      {error && <p className="field-error" role="alert">{error}</p>}
      {state === 'error' && <p className="field-error" role="alert">{text.retry}</p>}
      <button type="submit" className="primary-button" disabled={state === 'sending'}>{state === 'sending' ? text.sending : text.send}</button>
    </form>
  </main>;
}

export function FeedbackForm({ locale, sessionId }: { locale: Locale; sessionId?: string }) {
  const text = submissionCopy[locale];
  const key = useIdempotency();
  const [answer, setAnswer] = useState<'yes' | 'not_really' | ''>('');
  const [comment, setComment] = useState('');
  const [state, setState] = useState<'form' | 'sending' | 'accepted' | 'error'>('form');

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!answer) return;
    setState('sending');
    try {
      const response = await fetch('/api/feedback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ answer, comment, sessionId, idempotencyKey: key }) });
      setState(response.ok || response.status === 409 ? 'accepted' : 'error');
    } catch { setState('error'); }
  }

  if (state === 'accepted') return <main className="guest-main"><section className="state-card" role="status"><h1>{text.captured}</h1><p>{answer === 'yes' ? text.yes : text.notReally}</p><Link className="text-button" href={`/${locale}`}>{text.home}</Link></section></main>;

  return <main className="guest-main">
    <form className="intake" onSubmit={submit} noValidate>
      <h1 className="intake-heading">{text.feedbackTitle}</h1>
      <p>{text.feedbackIntro}</p>
      <div className="chip-grid">
        <button type="button" className="chip" aria-pressed={answer === 'yes'} onClick={() => setAnswer('yes')}>{text.yes}</button>
        <button type="button" className="chip" aria-pressed={answer === 'not_really'} onClick={() => setAnswer('not_really')}>{text.notReally}</button>
      </div>
      <div className="field"><label htmlFor="f-comment">{submissionCopy[locale].comment}</label><textarea id="f-comment" value={comment} maxLength={1000} onChange={event => setComment(event.target.value)} rows={3} /></div>
      {state === 'error' && <p className="field-error" role="alert">{text.retry}</p>}
      <button type="submit" className="primary-button" disabled={!answer || state === 'sending'}>{state === 'sending' ? text.sending : text.sendFeedback}</button>
    </form>
  </main>;
}
