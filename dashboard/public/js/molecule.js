// molecule.js — 2D structure rendering via RDKit.js (WebAssembly)
let _rdkit = null;
let _loadPromise = null;

function loadRDKit() {
  if (_rdkit) return Promise.resolve(_rdkit);
  if (_loadPromise) return _loadPromise;
  _loadPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://unpkg.com/@rdkit/rdkit/dist/RDKit_minimal.js';
    s.onload = () => window.initRDKitModule().then(rdk => { _rdkit = rdk; resolve(rdk); }).catch(reject);
    s.onerror = () => reject(new Error('RDKit failed to load'));
    document.head.appendChild(s);
  });
  return _loadPromise;
}

async function smilesToSVG(smiles) {
  const RDKit = await loadRDKit();
  const mol   = RDKit.get_mol(smiles);
  if (!mol?.is_valid()) { mol?.delete(); throw new Error('Invalid SMILES'); }
  const svg = mol.get_svg(420, 220);
  mol.delete();
  return svg;
}

export async function openMoleculeModal(mol) {
  const overlay = document.getElementById('mol-modal');
  overlay.classList.add('open');

  document.getElementById('mol-modal-name').textContent   = mol.name;
  document.getElementById('mol-modal-id').textContent     = mol.id;
  document.getElementById('mol-modal-smiles').textContent = mol.smiles ? `SMILES: ${mol.smiles}` : 'No structure data';

  const struct = document.getElementById('mol-modal-svg');
  struct.innerHTML = `<span style="font-size:12px;color:var(--text-xs);font-family:'JetBrains Mono',monospace">Loading RDKit…</span>`;

  // Properties
  const props = [
    { label: 'MW',           val: mol.mw   !== null ? `${mol.mw.toFixed(1)} Da` : '—', over: mol.mw   > 500 },
    { label: 'logP',         val: mol.logp !== null ? mol.logp.toFixed(2)        : '—', over: mol.logp > 5   },
    { label: 'HB Donors',    val: mol.hbd  !== null ? mol.hbd                   : '—', over: mol.hbd  > 5   },
    { label: 'HB Acceptors', val: mol.hba  !== null ? mol.hba                   : '—', over: mol.hba  > 10  },
  ];
  document.getElementById('mol-modal-props').innerHTML = props.map(p => `
    <div class="modal-prop">
      <div class="modal-prop-label">${p.label}</div>
      <div class="modal-prop-val ${p.over ? 'over' : ''}">${p.val}</div>
    </div>
  `).join('');

  if (mol.smiles) {
    try {
      const svg = await smilesToSVG(mol.smiles);
      struct.innerHTML = svg.replace('<svg', '<svg style="width:100%;height:auto;display:block;"');
    } catch {
      struct.innerHTML = `<span style="font-size:12px;color:var(--text-xs)">Could not render structure</span>`;
    }
  } else {
    struct.innerHTML = `<span style="font-size:12px;color:var(--text-xs)">No SMILES data for ${mol.id}</span>`;
  }
}

export function closeMoleculeModal() {
  document.getElementById('mol-modal')?.classList.remove('open');
}

export function initModal() {
  document.getElementById('mol-modal-close')?.addEventListener('click', closeMoleculeModal);
  document.getElementById('mol-modal')?.addEventListener('click', e => {
    if (e.target === document.getElementById('mol-modal')) closeMoleculeModal();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMoleculeModal(); });
}
