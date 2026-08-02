# Bioinformatics Explorer — Drug Discovery & Personalized Therapeutics

An interactive bioinformatics tool demonstrating two computational approaches
in modern drug development: **virtual compound screening** and **pharmacogenomic
outcome prediction**.

```
[Disease / Target] → [ChEMBL Database] → [Lipinski Filter] → [2D Structure]
     user input          REST API            Rule of 5          RDKit WASM

[Drug + Gene Variant] → [PharmGKB Guidelines] → [Clinical Outcome + Chart]
     user selection         hardcoded data          Chart.js bar chart
```

---

## Project Structure

```
bio-mini-project/
├── src/
│   └── server.js                     ← Express server — routes both pages, serves static files
├── dashboard/
│   ├── views/
│   │   ├── discovery.html            ← Drug Discovery page
│   │   └── genomics.html             ← Personalized Therapeutics page
│   └── public/
│       ├── css/
│       │   └── styles.css            ← Shared styles; CSS design tokens at the top
│       └── js/
│           ├── config.js             ← All hardcoded values (API base URL, thresholds, etc.)
│           ├── utils.js              ← Shared helper functions (status, formatting)
│           ├── lipinski.js           ← Lipinski Rule of 5 logic and property extraction
│           ├── search.js             ← ChEMBL REST API queries (name + indication fallback)
│           ├── molecule.js           ← RDKit.js WebAssembly structure rendering
│           ├── discovery.js          ← Drug Discovery page — pipeline, search, chart, table
│           └── genomics.js           ← Pharmacogenomics page — drug data, selection, chart
├── package.json
└── README.md
```

---

## Prerequisites

| Tool | Purpose | Download |
|------|---------|----------|
| **Node.js 18+** | Runs the Express server | https://nodejs.org |

An internet connection is required at runtime for:
- ChEMBL REST API (compound search)
- Chart.js and chartjs-plugin-annotation (CDN)
- RDKit.js WebAssembly (CDN, loaded on first structure click)

---

## Setup

### 1. Install dependencies
```bash
npm install
```

This installs Express — the only server-side dependency. All frontend libraries
load from CDN.

### 2. Start the server
```bash
npm start
```

For development with auto-restart on file changes:
```bash
npm run dev
```

### 3. Open in browser

| Page | URL |
|------|-----|
| Drug Discovery | http://localhost:3000/discovery |
| Personalized Therapeutics | http://localhost:3000/genomics |

### Stopping
```bash
Ctrl+C
```

---

## Pages

### Drug Discovery (`/discovery`)

Demonstrates the computational drug discovery pipeline end-to-end.

**Pipeline diagram**
Four interactive stages covering the bioinformatics workflow from target
identification to lead candidate selection. Click any stage to expand a
plain-English explanation with a direct citation to the Frontiers review paper.

**Compound search**
Enter a disease or biological target. The app queries the ChEMBL REST API using two strategies:

1. Molecule name search — `GET /molecule?pref_name__icontains={query}`
2. Indication fallback — if fewer than three results are returned, searches
   by MeSH disease heading via `GET /drug_indication?mesh_heading__icontains={query}`,
   then fetches each molecule individually

Results are deduplicated by ChEMBL ID and filtered to compounds with property data.

> **Note on search terms:** ChEMBL indexes diseases using MeSH controlled vocabulary.
> Single words and gene names are most reliable — use `cancer` rather than `lung cancer`,
> `KRAS` rather than `KRAS inhibitor`. The quick-tag buttons are pre-tested against
> ChEMBL's index.

**Chemical space scatter plot**
A Chart.js scatter plot of MW (y-axis) vs logP (x-axis) for all returned
compounds. The Lipinski safe zone (MW ≤ 500 Da, logP ≤ 5) is shaded and
annotated with boundary lines. Points are coloured green (pass) or red (fail).
Click any point to open the structure modal.

**Results table**
Displays molecular weight, logP, H-bond donors, H-bond acceptors, and a
pass/fail verdict for each compound. Values exceeding a Lipinski threshold
are highlighted in amber. Click any row to open the structure modal.

**2D structure modal**
Renders the compound's molecular structure as SVG using RDKit.js — the same
RDKit library used by ChEMBL server-side, compiled to WebAssembly. Structures
are generated client-side from SMILES strings already returned in the search
results. The WASM module is loaded once from CDN on first use; subsequent
renders are instant.

**Lipinski explainer**
A reference panel explaining each of the four Rule of 5 thresholds in plain
English, with a note that biologics (e.g. insulin, liraglutide) deliberately
fail the rule as they are given by injection rather than orally.

---

### Personalized Therapeutics (`/genomics`)

Demonstrates pharmacogenomics — how genetic variants in drug-metabolising
enzymes change whether a drug works, does nothing, or causes serious harm.

**Concept explainer**
Three annotation panels introduce the core idea before any interaction:
what pharmacogenomics is, how enzyme variants change drug metabolism, and
what the clinical consequences can be.

**Drug selector**
Six clinically significant drug-gene pairs are available:

| Drug | Gene | Class |
|------|------|-------|
| Warfarin | CYP2C9 / VKORC1 | Anticoagulant |
| Codeine | CYP2D6 | Opioid analgesic |
| Clopidogrel | CYP2C19 | Antiplatelet |
| Simvastatin | SLCO1B1 | Statin |
| Tamoxifen | CYP2D6 | Breast cancer treatment |
| Fluorouracil (5-FU) | DPYD | Chemotherapy |

**Drug info card**
On selecting a drug, a card appears explaining what the drug does and why
genetics are relevant for that specific drug-enzyme pair.

**Metaboliser type**
Four types per drug, corresponding to real allele combinations:

| Type | Description |
|------|-------------|
| Poor | Reduced/absent enzyme activity — drug accumulates or prodrug never activates |
| Intermediate | Partially reduced activity — modified exposure |
| Normal | Standard enzyme activity — expected response |
| Rapid/Ultrarapid | Increased activity from gene duplication — faster clearance or activation |

**Result card**
Shows the gene and specific variant, a plain-English description of what
happens physiologically, the clinical recommendation (sourced from PharmGKB),
and a risk classification (Low / Moderate / High).

**Exposure bar chart**
A Chart.js bar chart showing relative drug exposure across all four metaboliser
types for the selected drug, with the active selection highlighted. A reference
line marks normal exposure. Hover a bar for the variant name. The chart makes
the pharmacokinetic consequences visible at a glance — for example, codeine
in an ultrarapid metaboliser shows near-100% exposure (toxic morphine levels)
vs near-0% in a poor metaboliser (no analgesic effect).

---

## Configuration

All hardcoded values live in `dashboard/public/js/config.js`. Edit them there
rather than searching other files.

| Setting | What it controls |
|---------|-----------------|
| `CHEMBL_BASE` | ChEMBL API base URL |
| `MAX_RESULTS` | Maximum compounds shown per search (default: 15) |
| `CHART_Y_CAP` | MW axis cap on scatter plot — biologics above this shown as a note (default: 650 Da) |
| `LIPINSKI` | MW, logP, HBD, HBA thresholds |
| `QUICK_SEARCHES` | The quick-tag buttons below the search box — use single words or gene names that are known to work with ChEMBL's MeSH index |

To add a drug to the pharmacogenomics page, add an entry to the `DRUGS` array
in `dashboard/public/js/genomics.js` following the existing structure. Each
metaboliser type requires a `label`, `variant`, `exposure` (0–100, for the
chart), `effect`, `recommendation`, and `risk` (`low` / `moderate` / `high`).

---

## How It Works

### Server (`src/server.js`)
A minimal Express server with three jobs:
- Serve `discovery.html` at `/` and `/discovery`
- Serve `genomics.html` at `/genomics`
- Serve all files in `dashboard/public/` as static assets

No proxy, no session, no database. All data either comes from the ChEMBL API
at search time or is hardcoded from PharmGKB guidelines in `genomics.js`.

### ChEMBL API (`js/search.js`)
The ChEMBL REST API is queried directly from the browser — no server-side
proxy is needed because ChEMBL supports CORS for GET requests. Two-step
search: name first, indication fallback if fewer than three results are found.

### Lipinski filtering (`js/lipinski.js`)
Pure function — takes MW, logP, HBD, HBA and returns `{ pass, violations, rules }`.
A compound passes if it violates at most one rule, per Lipinski's original paper.

### Structure rendering (`js/molecule.js`)
RDKit.js is loaded from CDN once (as a WebAssembly module) on the first
structure click. It parses the SMILES string from the ChEMBL response and
generates an SVG directly in the browser — no server request needed.

### Charts (`js/discovery.js`, `js/genomics.js`)
Both pages use Chart.js with chartjs-plugin-annotation loaded from CDN.
The scatter plot uses Chart.js `scatter` type with custom tooltip callbacks.
The pharmacogenomics bar chart uses `bar` type with a reference annotation
line at 50% (normal exposure) and per-bar colour coding by risk level.

---

## Academic References

| Source | Relevance |
|--------|-----------|
| Zhang et al., *Front. Pharmacol.* 2025 ([link](https://www.frontiersin.org/journals/pharmacology/articles/10.3389/fphar.2025.1547131/full)) | ChEMBL as biological database (Table 1); Lipinski/ADMET property filtering; precision medicine pipeline |
| ACS Editors, *axial.acs.org* 2025 ([link](https://axial.acs.org/medicinal-chemistry/key-drug-discovery-research-for-biopharma-professionals-an-early-2025-review)) | AI/ML in target identification; QSAR models; computational screening |
| Lipinski et al., *Adv. Drug Deliv. Rev.* 2001 | Original Rule of 5 — implemented in `js/lipinski.js` |
| PharmGKB, Stanford University ([link](https://www.pharmgkb.org)) | All pharmacogenomics clinical data in `js/genomics.js` |
| ChEMBL Database, EMBL-EBI ([link](https://www.ebi.ac.uk/chembl/)) | Live compound search and SMILES data |
| RDKit.js ([link](https://www.rdkit.org)) | Client-side 2D molecular structure rendering |
