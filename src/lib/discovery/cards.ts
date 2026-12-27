import { discoveryCopy, taxonomyLabel } from '../../messages/discovery';
import type { DiscoveryRequest, RankedPlatform, RecommendationCard, TaxonomyItem } from './types';

export function buildCards(ranked: RankedPlatform[], request: DiscoveryRequest, taxonomy: TaxonomyItem[]): RecommendationCard[] {
  const copy = discoveryCopy[request.locale];
  return ranked.map(({ platform, matchedCategories, matchedCapability, applicableRestrictions }) => {
    const actionLabel = taxonomyLabel(taxonomy, 'action', matchedCapability.action, request.locale);
    const categoryLabels = matchedCategories.map(id => taxonomyLabel(taxonomy, 'category', id, request.locale)).join(', ');
    const locationLabel = taxonomyLabel(taxonomy, 'location', request.location, request.locale);
    const languageLabels = platform.languages.map(id => taxonomyLabel(taxonomy, 'language', id, request.locale)).join(', ');
    const verificationLabel = copy.results[platform.verification === 'verified' ? 'verified' : platform.verification === 'needs_check' ? 'needsCheck' : 'unverified'];
    return {
      id: platform.id,
      name: platform.name,
      typeLabel: taxonomyLabel(taxonomy, 'type', platform.type, request.locale),
      description: platform.descriptions[request.locale],
      reason: copy.reason(actionLabel, categoryLabels, locationLabel),
      coverageLabel: locationLabel,
      languagesLabel: languageLabels,
      actionLabel,
      restrictions: applicableRestrictions.map(r => ({ impact: r.impact, text: r.explanations[request.locale] })),
      verification: platform.verification,
      verificationLabel,
      lastCheckedAt: platform.lastCheckedAt,
      destination: matchedCapability.destination || platform.destination,
    };
  });
}
