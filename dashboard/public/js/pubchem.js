// pubchem.js — PubChem PUG REST property lookups (supports the Open Targets fallback)
// Docs: https://pubchem.ncbi.nlm.nih.gov/docs/pug-rest
import { fetchJSON } from './net.js';

const PUG_BASE = 'https://pubchem.ncbi.nlm.nih.gov/rest/pug';
const PROPS    = 'MolecularWeight,XLogP,HBondDonorCount,HBondAcceptorCount,CanonicalSMILES';

// Common salt / solvate suffixes that PubChem may not resolve as free names.
const SALT_SUFFIX = /\b(PHOSPHATE|HYDROCHLORIDE|SUCCINATE|SULFATE|DISODIUM|MONOSODIUM|ACETATE|FUMARATE|MALEATE|MESYLATE|TOSYLATE|CITRATE|NITRATE|CARBONATE|HYDRATE|METHANESULFONATE|GLUCONATE|TARTRATE|LACTATE|BROMIDE|CHLORIDE|IODIDE|HEMISULFATE|HCL)\b/;

function normalizeRawName(raw) {
  return String(raw)
    .split(',')[0]                       // drop trailing qualifiers
    .replace(/\([^)]*\)/g, ' ')           // e.g. "CISPLATIN (IV)" -> "CISPLATIN"
    .replace(/\s+/g, ' ')
    .trim();
}

async function propsFor(name) {
  const url = `${PUG_BASE}/compound/name/${encodeURIComponent(name)}/property/${PROPS}/JSON`;
  try {
    return await fetchJSON(url, { timeoutMs: 20000, retries: 0 });
  } catch {
    return null; // 404 / network — try the next candidate name
  }
}

/**
 * Fetch a molecule from PubChem and normalise it to the ChEMBL record shape used
 * elsewhere in the app, so it flows through extractProps() unchanged.
 *
 * @param {string|null} chemblId real ChEMBL id from Open Targets (display id)
 * @param {string}      rawName   drug name from Open Targets
 * @returns {Promise<object|null>} ChEMBL-shaped object, or null when unresolvable
 */
export async function fetchPubChemMolecule(chemblId, rawName) {
  const full = normalizeRawName(rawName).toUpperCase();
  if (!full || !/[A-Za-z]/.test(full)) return null;

  // Try: full name -> name minus salt suffix -> first token.
  const reduced = full.replace(SALT_SUFFIX, '').replace(/\s+/g, ' ').trim();
  const firstToken = full.split(' ')[0];
  const candidates = [...new Set([full, reduced, firstToken].filter(Boolean))];

  for (const candidate of candidates) {
    const data  = await propsFor(candidate);
    const props = data && data.PropertyTable && data.PropertyTable.Properties
      ? data.PropertyTable.Properties[0]
      : null;
    if (!props) continue;

    const smiles = props.CanonicalSMILES || props.ConnectivitySMILES || props.IsomericSMILES || null;
    const mw     = props.MolecularWeight != null ? parseFloat(props.MolecularWeight) : null;
    if (!smiles && !mw) return null; // mixture / metal / salt with no small-molecule data

    return {
      molecule_chembl_id:   chemblId || String(props.CID || ''),
      pref_name:            full,
      molecule_properties: {
        mw_freebase: props.MolecularWeight ?? null,
        alogp:       props.XLogP          ?? null,
        hbd:         props.HBondDonorCount    != null ? parseInt(props.HBondDonorCount)    : null,
        hba:         props.HBondAcceptorCount != null ? parseInt(props.HBondAcceptorCount) : null,
      },
      molecule_structures: { canonical_smiles: smiles },
    };
  }
  return null;
}