'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { discoveryCopy } from '../messages/discovery';
import type { Journey, Locale, RecommendationCard, TaxonomyItem } from '../lib/discovery/types';

type Props = { locale: Locale; journey: Journey; taxonomy: TaxonomyItem[] };

type FieldErrors = Record<string, string>;
type DiscoveryDraft = {
  actions: string[];
  categories: string[];
  location: string;
  languages: string[];
  sessionId: string | null;
};

function isDiscoveryDraft(value: unknown): value is DiscoveryDraft {
  if (!value || typeof value !== 'object') return false;
  const draft = value as Partial<DiscoveryDraft>;
  return Array.isArray(draft.actions) && draft.actions.every(item => typeof item === 'string')
    && Array.isArray(draft.categories) && draft.categories.every(item => typeof item === 'string')
    && typeof draft.location === 'string'
    && Array.isArray(draft.languages) && draft.languages.every(item => typeof item === 'string')
    && (typeof draft.sessionId === 'string' || draft.sessionId === null);
}

function readDiscoveryDraft(key: string): DiscoveryDraft | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (value && typeof value === 'object' && 'action' in value && !('actions' in value)) {
      const old = value as { action?: unknown; actions?: string[] };
      old.actions = typeof old.action === 'string' && old.action ? [old.action] : [];
    }
    if (!isDiscoveryDraft(value)) {
      console.error('Invalid saved discovery draft');
      return null;
    }
    return value;
  } catch (error) {
    console.error('Could not restore discovery draft', error);
    return null;
  }
}

function writeDiscoveryDraft(key: string, draft: DiscoveryDraft) {
  try {
    sessionStorage.setItem(key, JSON.stringify(draft));
  } catch (error) {
    console.error('Could not save discovery draft', error);
  }
}

export function DiscoveryFlow({ locale, journey, taxonomy }: Props) {
  const text = discoveryCopy[locale];
  const journeyText = journey === 'pass-it-on' ? text.passItOn : text.findIt;
  const actions = useMemo(() => taxonomy.filter(t => t.kind === 'action' && t.journey === journey), [taxonomy, journey]);
  const categories = useMemo(() => taxonomy.filter(t => t.kind === 'category'), [taxonomy]);
  const locations = useMemo(() => taxonomy.filter(t => t.kind === 'location'), [taxonomy]);
  const languages = useMemo(() => taxonomy.filter(t => t.kind === 'language'), [taxonomy]);

  const [selectedActions, setSelectedActions] = useState<string[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [location, setLocation] = useState(locations[0]?.id ?? '');
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [phase, setPhase] = useState<'form' | 'loading' | 'results' | 'empty' | 'error'>('form');
  const [cards, setCards] = useState<RecommendationCard[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [submittingFeedback, setSubmittingFeedback] = useState(false);
  const [draftLoaded, setDraftLoaded] = useState(false);
  const sessionRequest = useRef<Promise<string | null> | null>(null);
  const draftKey = `shuk-discovery-draft:${journey}`;

  useEffect(() => {
    let active = true;
    const draft = readDiscoveryDraft(draftKey);
    queueMicrotask(() => {
      if (!active) return;
      if (draft) {
        setSelectedActions(draft.actions);
        setSelectedCategories(draft.categories);
        setLocation(draft.location);
        setSelectedLanguages(draft.languages);
        setSessionId(draft.sessionId);
      }
      setDraftLoaded(true);
    });
    if (draft?.sessionId) {
      sessionRequest.current = Promise.resolve(draft.sessionId);
      return () => { active = false; };
    }
    sessionRequest.current = fetch('/api/discovery/session', { method: 'POST', body: JSON.stringify({ journey }) })
      .then(response => {
        if (!response.ok) throw new Error(`Session request failed with ${response.status}`);
        return response.json();
      })
      .then(data => data?.sessionId ?? null)
      .catch(error => {
        console.error('Could not start discovery session', error);
        return null;
      });
    void sessionRequest.current.then(id => { if (active && id) setSessionId(id); });
    return () => { active = false; };
  }, [draftKey, journey]);

  useEffect(() => {
    if (!draftLoaded) return;
    writeDiscoveryDraft(draftKey, {
      actions: selectedActions,
      categories: selectedCategories,
      location,
      languages: selectedLanguages,
      sessionId,
    });
  }, [selectedActions, draftKey, draftLoaded, location, selectedCategories, selectedLanguages, sessionId]);

  function toggleAction(id: string) {
    setSelectedActions(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id]);
  }
  function toggleCategory(id: string) {
    setSelectedCategories(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id]);
  }
  function toggleLanguage(id: string) {
    setSelectedLanguages(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id]);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPhase('loading');
    setErrors({});
    try {
      const requestSessionId = sessionId ?? await sessionRequest.current;
      const response = await fetch('/api/discovery/recommendations', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ journey, actions: selectedActions, categories: selectedCategories, location, languages: selectedLanguages, locale, sessionId: requestSessionId }),
      });
      if (response.status === 422) {
        const problem = await response.json() as { fields?: FieldErrors };
        setErrors(problem.fields ?? { form: 'Invalid request' });
        setPhase('form');
        return;
      }
      if (!response.ok) { setPhase('error'); return; }
      const data = await response.json() as { cards: RecommendationCard[]; sessionId?: string };
      if (data.sessionId) setSessionId(data.sessionId);
      setCards(data.cards);
      setFeedbackSent(false);
      setPhase(data.cards.length ? 'results' : 'empty');
    } catch {
      setPhase('error');
    }
  }

  function recordOpening(card: RecommendationCard) {
    if (!card.receipt) return;
    const eventKey = `${card.receipt.slice(-22)}-${Date.now()}`;
    void fetch('/api/discovery/opening', { method: 'POST', keepalive: true, body: JSON.stringify({ receipt: card.receipt, eventKey }) }).catch(() => {});
  }

  async function sendFeedback(answer: 'yes' | 'not_really') {
    if (!sessionId || submittingFeedback) return;
    setSubmittingFeedback(true);
    try {
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ answer, sessionId, idempotencyKey: `inline-${sessionId}-${answer}` }),
      });
      if (response.ok || response.status === 409) setFeedbackSent(true);
    } finally {
      setSubmittingFeedback(false);
    }
  }

  const label = (kind: string, id: string) => taxonomy.find(t => t.kind === kind && t.id === id)?.labels[locale] ?? id;
  const summaryCategories = selectedCategories.length ? selectedCategories : categories.map(item => item.id);
  const summaryLanguages = selectedLanguages.length ? selectedLanguages : languages.map(item => item.id);

  if (phase !== 'form' && phase !== 'loading') {
    return <Results
      text={text}
      phase={phase}
      cards={cards}
      summary={[...selectedActions.map(id => label('action', id)), ...summaryCategories.map(id => label('category', id)), label('location', location), ...summaryLanguages.map(id => label('language', id))]}
      onEdit={() => setPhase('form')}
      onOpen={recordOpening}
      feedback={{ sent: feedbackSent, pending: submittingFeedback, send: sendFeedback }}
      cardLocale={locale}
    />;
  }

  return <main className="guest-main">
    <form className="intake" onSubmit={submit} noValidate>
      <p className="step-tag">{journeyText.step}</p>
      <h1 className="intake-heading">{journeyText.heading}</h1>
      <fieldset>
        <legend>{text.action}</legend>
        <div className="chip-grid">
          {actions.map(item => <button key={item.id} type="button" className="chip" aria-pressed={selectedActions.includes(item.id)} onClick={() => toggleAction(item.id)}>{item.labels[locale]}</button>)}
        </div>
        <p className="hint">{text.actionHint}</p>
        {errors.action && <p className="field-error">{errors.action}</p>}
      </fieldset>
      <fieldset>
        <legend>{text.category}</legend>
        <div className="chip-grid">
          {categories.map(item => <button key={item.id} type="button" className="chip" aria-pressed={selectedCategories.includes(item.id)} onClick={() => toggleCategory(item.id)}>{item.labels[locale]}</button>)}
        </div>
        <p className="hint">{text.categoryHint}</p>
        {errors.categories && <p className="field-error">{errors.categories}</p>}
      </fieldset>
      <div className="field">
        <label htmlFor="location">{text.location}</label>
        <select id="location" value={location} onChange={event => setLocation(event.target.value)}>
          {locations.map(item => <option key={item.id} value={item.id}>{item.labels[locale]}</option>)}
        </select>
        <p className="hint">{text.locationHint}</p>
        {errors.location && <p className="field-error">{errors.location}</p>}
      </div>
      <fieldset>
        <legend>{text.platformLanguage}</legend>
        <div className="chip-grid">
          {languages.map(item => <button key={item.id} type="button" className="chip" aria-pressed={selectedLanguages.includes(item.id)} onClick={() => toggleLanguage(item.id)} lang={item.id}>{item.labels[locale]}</button>)}
        </div>
        <p className="hint">{text.languageHint}</p>
        {errors.languages && <p className="field-error">{errors.languages}</p>}
      </fieldset>
      {errors.form && <p className="field-error" role="alert">{errors.form}</p>}
      <input type="hidden" name="journey" value={journey} />
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="session" value={sessionId ?? ''} />
      <button type="submit" className="primary-button" disabled={phase === 'loading'}>{phase === 'loading' ? text.results.loading : journeyText.submit}</button>
    </form>
  </main>;
}

type ResultsProps = {
  text: typeof discoveryCopy.en;
  phase: 'results' | 'empty' | 'error';
  cards: RecommendationCard[];
  summary: string[];
  onEdit(): void;
  onOpen(card: RecommendationCard): void;
  feedback: { sent: boolean; pending: boolean; send(answer: 'yes' | 'not_really'): void };
};

function Results({ text, phase, cards, summary, onEdit, onOpen, feedback, cardLocale }: ResultsProps & { cardLocale: string }) {
  return <main className="guest-main">
    <section className="search-summary">
      <p className="summary-label">{text.results.yourSearch}</p>
      <ul className="summary-chips">{summary.map(value => <li key={value}>{value}</li>)}</ul>
      <button type="button" className="text-button" onClick={onEdit}>{text.results.edit}</button>
    </section>
    {phase === 'error' ? <section className="state-card" role="alert"><h1>{text.results.errorTitle}</h1><p>{text.results.errorBody}</p><button type="button" className="primary-button" onClick={onEdit}>{text.results.retry}</button></section>
      : phase === 'empty' ? <section className="state-card"><h1>{text.results.emptyTitle}</h1><p>{text.results.emptyBody}</p><button type="button" className="text-button" onClick={onEdit}>{text.results.edit}</button></section>
      : <>
        <h2 className="results-count">{text.results.places(cards.length)}</h2>
        <ol className="recommendations">
          {cards.map((card, index) => <li key={card.id} className="recommendation">
            <div className="recommendation-head">
              <span className="recommendation-number">{index + 1}</span>
              <div>
                <h3>{card.name}</h3>
                <div className="tag-row">
                  <span className="tag">{card.typeLabel}</span>
                  {card.languagesLabel.split(', ').filter(Boolean).map(language => <span className="tag" key={language}>{language}</span>)}
                  <span className="tag">{card.actionLabel}</span>
                </div>
              </div>
              <span className={`status status--${card.verification}`}>
                {card.verification === 'verified' && <span aria-hidden="true">✓ </span>}
                {card.verification === 'needs_check' && <span aria-hidden="true">! </span>}
                {card.verificationLabel}
                {card.lastCheckedAt && card.verification === 'verified' && <span className="status-date"> · {new Date(card.lastCheckedAt).toLocaleDateString(cardLocale, { timeZone: 'Europe/Berlin' })}</span>}
              </span>
            </div>
            <p className="why"><strong>{text.results.why}</strong> {card.description}</p>
            <p className="meta">{card.reason}</p>
            <p className="meta">{text.results.coverage} {card.coverageLabel} · {text.results.languages} {card.languagesLabel}</p>
            {card.restrictions.map(restriction => <p key={restriction.text} className="notice notice--restriction"><span aria-hidden="true">!</span> <span>{text.results.restriction} {restriction.text}</span></p>)}
            <a className="primary-button open-link" href={card.destination} target="_blank" rel="external noopener noreferrer" onClick={() => onOpen(card)}>
              {text.results.openOn} {card.name} <span aria-hidden="true">↗</span><span className="sr-only">{text.results.opensNew}</span>
            </a>
          </li>)}
        </ol>
        <section className="feedback-panel">
          <h2>{text.results.feedback}</h2>
          {feedback.sent ? <p role="status">{text.results.thanks}</p> : <div className="chip-grid">
            <button type="button" className="chip" disabled={feedback.pending} onClick={() => feedback.send('yes')}>{text.results.yes}</button>
            <button type="button" className="chip" disabled={feedback.pending} onClick={() => feedback.send('not_really')}>{text.results.notReally}</button>
          </div>}
        </section>
      </>}
  </main>;
}
