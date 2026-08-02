// lipinski.js — Lipinski Rule of 5 logic
import { LIPINSKI } from './config.js';

/**
 * Evaluate a molecule against Lipinski's Rule of 5.
 * A molecule passes if it has at most 1 violation (per the original paper).
 */
export function lipinskiCheck(mw, logp, hbd, hba) {
  const rules = [
    { label: 'MW',   pass: mw   !== null && mw   <= LIPINSKI.MW   },
    { label: 'logP', pass: logp !== null && logp <= LIPINSKI.LOGP },
    { label: 'HBD',  pass: hbd  !== null && hbd  <= LIPINSKI.HBD  },
    { label: 'HBA',  pass: hba  !== null && hba  <= LIPINSKI.HBA  },
  ];
  const violations = rules.filter(r => !r.pass).length;
  return { pass: violations <= 1, violations, rules };
}

/** Extract and normalise properties from a raw ChEMBL molecule object */
export function extractProps(mol) {
  const p = mol.molecule_properties || {};
  return {
    name:   mol.pref_name || mol.molecule_chembl_id,
    id:     mol.molecule_chembl_id,
    mw:     parseFloat(p.mw_freebase || p.full_mwt) || null,
    logp:   parseFloat(p.alogp)  || null,
    hbd:    p.hbd != null ? parseInt(p.hbd)  : null,
    hba:    p.hba != null ? parseInt(p.hba)  : null,
    smiles: mol.molecule_structures?.canonical_smiles || null,
  };
}

/** Returns true if a value exceeds its Lipinski threshold */
export function isOver(key, val) {
  if (val === null) return false;
  return val > LIPINSKI[key];
}
