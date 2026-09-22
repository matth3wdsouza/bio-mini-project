// ot.js — Open Targets Platform GraphQL (live fallback source for drug search)
// Docs: https://platform-docs.opentargets.org/  ·  API: https://api.platform.opentargets.org/api/v4/graphql
import { postJSON } from './net.js';

const OT_URL = 'https://api.platform.opentargets.org/api/v4/graphql';

const SEARCH_Q = `query($q: String!) {
  search(queryString: $q, entityNames: ["disease", "target"]) {
    hits { id name entity }
  }
}`;

// drugAndClinicalCandidates = the "known drugs + clinical candidates" list
const DISEASE_DRUGS_Q = `query($id: String!) {
  disease(efoId: $id) {
    name
    drugAndClinicalCandidates { rows { drug { id name } } }
  }
}`;

const TARGET_DRUGS_Q = `query($id: String!) {
  target(ensemblId: $id) {
    drugAndClinicalCandidates { rows { drug { id name } } }
  }
}`;

async function graphql(query, variables) {
  const data = await postJSON(OT_URL, { query, variables }, { timeoutMs: 20000, retries: 1 });
  if (data.errors && data.errors.length) {
    throw new Error(`Open Targets error: ${data.errors[0].message}`);
  }
  return data.data;
}

/**
 * Find candidate drugs for a disease, gene or target name.
 * Returns [{ chemblId, name }] with duplicates removed.
 *
 * Tries matching diseases first, then gene/target entities — whichever
 * yields drug candidates wins (e.g. "KRAS" is a target, not a disease).
 */
export async function searchOpenTargets(query) {
  const data = await graphql(SEARCH_Q, { q: query });
  const hits = (data.search && data.search.hits) || [];
  if (!hits.length) throw new Error(`Open Targets: no disease or target found for "${query}"`);

  const ql         = String(query).trim().toLowerCase();
  const isGeneLike = /^[A-Z0-9][A-Z0-9-]{1,9}$/.test(ql);          // e.g. KRAS, BRCA1
  const exact      = hits.filter(h => (h.name || '').toLowerCase() === ql);
  let first        = hits[0];
  if (exact.length) {
    const targetExact   = exact.find(h => /^ENSG/.test(h.id));
    const diseaseExact  = exact.find(h => /^(MONDO|EFO|Orphanet)/.test(h.id));
    first = (isGeneLike && targetExact) ? targetExact : (diseaseExact || targetExact || exact[0]);
  }

  const diseaseHits = hits.filter(h => /^(MONDO|EFO|Orphanet)/.test(h.id));
  const targetHits  = hits.filter(h => /^ENSG/.test(h.id));
  const otherHits   = hits.filter(h => !diseaseHits.includes(h) && !targetHits.includes(h));
  const ordered     = [first, ...diseaseHits.filter(h => h !== first),
                              ...targetHits.filter(h => h !== first),
                              ...otherHits.filter(h => h !== first)];

  const seen  = new Set();
  const drugs = [];
  for (const entity of ordered) {
    if (!entity.id) continue;
    const isTarget = /^ENSG/.test(entity.id);
    const fetched  = await graphql(isTarget ? TARGET_DRUGS_Q : DISEASE_DRUGS_Q, { id: entity.id });
    const holder   = isTarget ? fetched.target : fetched.disease;
    const rows     = (holder && holder.drugAndClinicalCandidates && holder.drugAndClinicalCandidates.rows) || [];
    for (const r of rows) {
      const d = r.drug;
      if (!d || !d.id || seen.has(d.id)) continue;
      seen.add(d.id);
      drugs.push({ chemblId: d.id, name: (d.name || '').trim() });
    }
    if (drugs.length) break; // first entity with candidates wins
  }
  return drugs;
}