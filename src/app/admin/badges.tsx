export function StatusBadge({ publication, verification }: { publication: string; verification: string }) {
  if (publication === 'published' && verification === 'verified') return <span className="badge badge--verified">Verified</span>;
  if (verification === 'needs_check') return <span className="badge badge--needs_check">Needs check</span>;
  if (publication === 'inactive') return <span className="badge badge--neutral">Inactive</span>;
  if (publication === 'archived') return <span className="badge badge--neutral">Archived</span>;
  return <span className="badge badge--draft">Draft</span>;
}

export function MetadataTag({ children }: { children: string }) {
  return <span className="tag">{children}</span>;
}
