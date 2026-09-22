// search.js — ChEMBL REST API queries, with a live Open Targets + PubChem fallback
import { CHEMBL_BASE } from './config.js';
import { fetchJSON }  from './net.js';
import { searchOpenTargets }      from './ot.js';
import { fetchPubChemMolecule }   from './pubchem.js';

// ChEMBL can be slow / flaky under load — bound the wait and bail to the
// fallback when it drags, so a demo never hangs for a minute.
const CH_OPTS = { timeoutMs: 12000, retries: 0 };
const CH_SLOW_MS = 8000; // if the first call takes this long, don't bother with a slower second call

/**
 * Search ChEMBL by molecule name, falling back to disease indication.
 *
 * Returns { molecules, source } where `molecules` are raw ChEMBL-shaped objects
 * (or PubChem records normalised to that shape) and `source` is
 * 'chembl' or 'opentargets'.
 */
export async function searchChEMBL(query, onStatus) {
  try {
    onStatus('Querying ChEMBL by molecule name…');
    const t0       = Date.now();
    const byName   = await _fetchByName(query);
    const nameMs   = Date.now() - t0;
    if (byName.length >= 3) return { molecules: byName, source: 'chembl' };
    if (nameMs > CH_SLOW_MS) {
      console.warn(`[search] ChEMBL name search slow (${nameMs}ms) — using fallback.`);
      return _searchOpenTargetsFallback(query, onStatus);
    }

    onStatus('Searching by disease indication…');
    const byIndication = await _fetchByIndication(query, onStatus);
    const merged = _dedupe([...byName, ...byIndication]);
    if (merged.length) return { molecules: merged, source: 'chembl' };
  } catch (err) {
    console.warn('[search] ChEMBL failed — trying Open Targets fallback.', err);
  }

  return _searchOpenTargetsFallback(query, onStatus);
}

/** Live fallback: Open Targets (disease/target -> drugs) + PubChem (properties). */
async function _searchOpenTargetsFallback(query, onStatus) {
  try {
    onStatus('ChEMBL unreachable — querying Open Targets…');
    const drugs = await searchOpenTargets(query);
    if (!drugs.length) return { molecules: [], source: 'chembl' };

    onStatus(`Open Targets found ${drugs.length} candidates — fetching properties from PubChem…`);
    const capped = drugs.slice(0, 18);
    const out = [];
    for (let i = 0; i < capped.length; i += 6) {       // keep concurrency modest
      const batch = await Promise.all(
        capped.slice(i, i + 6).map(d => fetchPubChemMolecule(d.chemblId, d.name))
      );
      out.push(...batch.filter(Boolean));
    }
    if (!out.length) return { molecules: [], source: 'chembl' };
    return { molecules: out, source: 'opentargets' };
  } catch (err) {
    console.warn('[search] Open Targets fallback failed.', err);
    return { molecules: [], source: 'chembl' };
  }
}

function _dedupe(list) {
  const seen = new Set();
  return list.filter(m => {
    if (seen.has(m.molecule_chembl_id)) return false;
    seen.add(m.molecule_chembl_id);
    return true;
  });
}

async function _fetchByName(query) {
  const url  = `${CHEMBL_BASE}/molecule?pref_name__icontains=${encodeURIComponent(query)}&format=json&limit=20`;
  const data = await fetchJSON(url, CH_OPTS);
  return _withProps(data.molecules || []);
}

async function _fetchByIndication(query, onStatus) {
  const url  = `${CHEMBL_BASE}/drug_indication?mesh_heading__icontains=${encodeURIComponent(query)}&format=json&limit=40`;
  const data = await fetchJSON(url, CH_OPTS);
  const indications = data.drug_indications || [];
  if (!indications.length) return [];

  const ids = [...new Set(indications.map(i => i.molecule_chembl_id).filter(Boolean))].slice(0, 18);
  onStatus(`Found ${ids.length} candidates — fetching details…`);

  const results = await Promise.all(
    ids.map(id => fetchJSON(`${CHEMBL_BASE}/molecule/${id}?format=json`, { timeoutMs: 12000, retries: 0 })
      .catch(() => null))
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