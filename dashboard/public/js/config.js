// config.js — central configuration
// Change values here rather than hunting through other files

export const CHEMBL_BASE  = 'https://www.ebi.ac.uk/chembl/api/data';
export const MAX_RESULTS  = 15;
export const CHART_Y_CAP  = 650; // Da — biologics above this shown as arrows

// Lipinski thresholds
export const LIPINSKI = {
  MW:  500,
  LOGP: 5,
  HBD:  5,
  HBA: 10,
};

// Quick search tags
export const QUICK_SEARCHES = ['malaria', 'cancer', 'HIV', 'diabetes', 'KRAS', 'alzheimer'];
