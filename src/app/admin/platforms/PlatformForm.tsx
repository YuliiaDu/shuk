import { savePlatformAction } from './actions';
import './platforms-admin.css';

type Option = { id: string; labels: { en: string }; journey?: string | null };
type PlatformRow = {
  id: string; name: string; type_id: string; destination: string; descriptions: Record<string, string>;
  publication: string; verification: string; last_checked_at: string | null; restriction_review_status: 'unknown' | 'none' | 'listed';
  rank_adjustment: number; version: number;
};

export function PlatformForm({ platform, options, capabilities = [], restrictions = [], languages = [] }: {
  platform: PlatformRow | null;
  options: { types: Option[]; categories: Option[]; actions: Option[]; languages: Option[]; locations: Option[] };
  capabilities?: { action_id: string; category_id: string; destination: string | null }[];
  restrictions?: { action_id: string | null; category_id: string | null; impact: string; subtype_note: string | null; explanations: Record<string, string> }[];
  languages?: string[];
}) {
  return <form className="admin-card" action={savePlatformAction}>
    {platform && <input type="hidden" name="id" value={platform.id} />}
    {platform && <input type="hidden" name="version" value={platform.version} />}
    <div className="field"><label htmlFor="name">Name</label><input id="name" name="name" defaultValue={platform?.name} required maxLength={150} /></div>
    <div className="field"><label htmlFor="destination">Link</label><input id="destination" name="destination" type="url" defaultValue={platform?.destination} placeholder="https://" required /></div>
    <div className="field"><label htmlFor="type">Type</label><select id="type" name="type" defaultValue={platform?.type_id} required>{options.types.map(item => <option key={item.id} value={item.id}>{item.labels.en}</option>)}</select></div>
    {(['en', 'uk', 'de'] as const).map(locale => <div className="field" key={locale}><label htmlFor={`description_${locale}`}>Description ({locale === 'uk' ? 'UA' : locale.toUpperCase()})</label><textarea id={`description_${locale}`} name={`description_${locale}`} defaultValue={platform?.descriptions?.[locale]} required rows={3} /></div>)}
    <div className="field"><label htmlFor="location">Location</label><select id="location" name="location" defaultValue={options.locations[0]?.id}>{options.locations.map(item => <option key={item.id} value={item.id}>{item.labels.en}</option>)}</select></div>
    <fieldset><legend>Languages</legend>{options.languages.map(item => <label key={item.id}><input type="checkbox" name="language" value={item.id} defaultChecked={languages.includes(item.id)} /> {item.labels.en}</label>)}</fieldset>
    <fieldset className="admin-capabilities"><legend>Actions and categories</legend>
      <p className="meta">Expand an action to select its categories.</p>
      {options.actions.map(action => <details className="admin-capability-action" key={action.id} open={capabilities.some(c => c.action_id === action.id)}>
        <summary>{action.labels.en}</summary>
        <div className="admin-capability-categories">{options.categories.map(category => {
          const existing = capabilities.find(c => c.action_id === action.id && c.category_id === category.id);
          return <label className="admin-capability-chip" key={category.id}><input type="checkbox" name="capability" value={`${action.id}|${category.id}|${existing?.destination ?? ''}`} defaultChecked={Boolean(existing)} /><span>{category.labels.en}</span></label>;
        })}</div>
      </details>)}
      {capabilities.filter(c => !options.actions.some(a => a.id === c.action_id) || !options.categories.some(category => category.id === c.category_id)).map(c => <input key={`${c.action_id}|${c.category_id}`} type="hidden" name="capability" value={`${c.action_id}|${c.category_id}|${c.destination ?? ''}`} />)}
    </fieldset>
    <fieldset><legend>Restrictions</legend>
      {restrictions.map((restriction, index) => <span key={index}><input type="hidden" name="restriction" value={`${restriction.action_id ?? ''}|${restriction.category_id ?? ''}|${restriction.impact}|${restriction.subtype_note ?? ''}|${restriction.explanations.en}|${restriction.explanations.uk}|${restriction.explanations.de}`} /></span>)}
      <p className="meta">Existing restrictions are preserved. Add new ones in the database workflow before publishing if item-level exclusions are needed.</p>
    </fieldset>
    <div className="field"><label htmlFor="publication">Publication</label><select id="publication" name="publication" defaultValue={platform?.publication ?? 'draft'}>{['draft', 'published', 'inactive', 'archived'].map(value => <option key={value}>{value}</option>)}</select></div>
    <div className="field"><label htmlFor="verification">Verification</label><select id="verification" name="verification" defaultValue={platform?.verification ?? 'unverified'}>{['unverified', 'verified', 'needs_check'].map(value => <option key={value}>{value}</option>)}</select></div>
    <div className="field"><label htmlFor="lastCheckedAt">Last checked</label><input id="lastCheckedAt" name="lastCheckedAt" type="datetime-local" defaultValue={platform?.last_checked_at?.slice(0, 16)} /></div>
    <div className="field"><label htmlFor="rankAdjustment">Rank adjustment (−1 to 1)</label><input id="rankAdjustment" name="rankAdjustment" type="number" min={-1} max={1} step={0.1} defaultValue={platform?.rank_adjustment ?? 0} /></div>
    <div className="field"><label htmlFor="restrictionStatus">Restriction review status</label><select id="restrictionStatus" name="restrictionStatus" defaultValue={platform?.restriction_review_status ?? 'unknown'}><option value="unknown">Unknown — not reviewed</option><option value="none">None — confirmed absence</option><option value="listed">Listed — restrictions documented</option></select></div>
    <button className="primary-button" type="submit">Save</button>
  </form>;
}
