// search.js — ChEMBL REST API queries
import { CHEMBL_BASE } from './config.js';

/**
 * Search ChEMBL by molecule name, falling back to disease indication.
 * Returns an array of raw ChEMBL molecule objects with property data.
 */
export async function searchChEMBL(query, onStatus) {
  onStatus('Querying ChEMBL by molecule name…');
  const byName = await _fetchByName(query);
  if (byName.length >= 3) return byName;

  onStatus('Searching by disease indication…');
  const byIndication = await _fetchByIndication(query, onStatus);

  // Merge and deduplicate
  const seen = new Set();
  return [...byName, ...byIndication].filter(m => {
    if (seen.has(m.molecule_chembl_id)) return false;
    seen.add(m.molecule_chembl_id);
    return true;
  });
}

async function _fetchByName(query) {
  const url  = `${CHEMBL_BASE}/molecule?pref_name__icontains=${encodeURIComponent(query)}&format=json&limit=20`;
  const res  = await fetch(url);
  const data = await res.json();
  return _withProps(data.molecules || []);
}

async function _fetchByIndication(query, onStatus) {
  const url  = `${CHEMBL_BASE}/drug_indication?mesh_heading__icontains=${encodeURIComponent(query)}&format=json&limit=40`;
  const res  = await fetch(url);
  const data = await res.json();
  const indications = data.drug_indications || [];
  if (!indications.length) return [];

  const ids = [...new Set(indications.map(i => i.molecule_chembl_id).filter(Boolean))].slice(0, 18);
  onStatus(`Found ${ids.length} candidates — fetching details…`);

  const results = await Promise.all(
    ids.map(id => fetch(`${CHEMBL_BASE}/molecule/${id}?format=json`).then(r => r.json()).catch(() => null))
  );
  return _withProps(results.filter(Boolean));
}

/** Keep only molecules that have at least MW data */
function _withProps(molecules) {
  return molecules.filter(m => {
    const p = m.molecule_properties;
    return p && (p.mw_freebase || p.full_mwt);
  });
}
