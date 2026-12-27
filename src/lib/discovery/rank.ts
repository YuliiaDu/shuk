import type { Catalog, DiscoveryRequest, Platform, RankedPlatform } from './types';

function restrictionMatches(restriction: Platform['restrictions'][number], action: string, category: string) {
  const actionMatches = restriction.action === null || restriction.action === action;
  const categoryMatches = restriction.category === null || restriction.category === category;
  return actionMatches && categoryMatches;
}

function isExcluded(platform: Platform, action: string, category: string) {
  return platform.restrictions.some(r => r.impact === 'exclude' && !r.subtypeNote && restrictionMatches(r, action, category));
}

export function rankPlatforms(request: DiscoveryRequest, catalog: Catalog): RankedPlatform[] {
  const ranked: RankedPlatform[] = [];
  for (const platform of catalog.platforms) {
    const coverage = platform.coverage.find(c => c.location === request.location);
    if (!coverage) continue;
    const matchedCapabilities = platform.capabilities.filter(c => request.actions.includes(c.action) && request.categories.includes(c.category));
    if (!matchedCapabilities.length) continue;
    const eligibleCapabilities = matchedCapabilities.filter(c => !isExcluded(platform, c.action, c.category));
    if (!eligibleCapabilities.length) continue;
    const eligibleCategories = [...new Set(eligibleCapabilities.map(c => c.category))];
    const matchedCapability = [...eligibleCapabilities].sort((a, b) => a.category.localeCompare(b.category) || a.action.localeCompare(b.action))[0];
    const applicableRestrictions = platform.restrictions.filter(r => {
      return matchedCapabilities.some(c => restrictionMatches(r, c.action, c.category));
    });
    const categoryOverlap = eligibleCategories.length / request.categories.length;
    const locality = coverage.direct ? 1 : 0.5;
    const languageOverlap = request.languages.length === 0 ? 0 : platform.languages.filter(l => request.languages.includes(l)).length / request.languages.length;
    const verification = platform.verification === 'verified' ? 1 : 0;
    const score = catalog.weights.category * categoryOverlap + catalog.weights.locality * locality + catalog.weights.language * languageOverlap + catalog.weights.verification * verification + platform.rankAdjustment;
    ranked.push({ platform, score, matchedCategories: [...new Set(eligibleCapabilities.filter(c => c.action === matchedCapability.action).map(c => c.category))], matchedCapability, applicableRestrictions, directCoverage: coverage.direct, languageOverlap });
  }
  return ranked.sort((a, b) => b.score - a.score || a.platform.id.localeCompare(b.platform.id));
}
