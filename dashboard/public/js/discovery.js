// discovery.js — Drug Discovery page
import { searchChEMBL }                       from './search.js';
import { lipinskiCheck, extractProps, isOver } from './lipinski.js';
import { openMoleculeModal, initModal }        from './molecule.js';
import { statusLoading, statusError, fmt }     from './utils.js';
import { MAX_RESULTS, QUICK_SEARCHES }         from './config.js';

// Register Chart.js annotation plugin
Chart.register(window['chartjs-plugin-annotation']);

// ── Pipeline ──────────────────────────────────────────────────────
const PIPELINE = [
  {
    text: 'Scientists identify a protein or gene that drives a disease. If a drug can interfere with this target, it may treat the condition. Bioinformatics tools — including genomics databases and protein structure analysis — are used to find and validate these targets computationally before any lab work begins.',
    ref:  'Zhang et al., Frontiers in Pharmacology (2025) — Section 2: Target identification'
  },
  {
    text: 'Once a target is known, researchers query databases like ChEMBL, UniProt, and the Protein Data Bank to find molecules already known to interact with similar targets. This is far faster than testing compounds randomly — the database does the first layer of screening in seconds.',
    ref:  'Zhang et al. (2025) — Table 1: Commonly used biological databases (ChEMBL listed as biomarker/compound database)'
  },
  {
    text: "Not every molecule that binds a target makes a safe, effective drug. Lipinski's Rule of 5 checks basic drug-likeness: can the body absorb it? More advanced methods (ADMET, QSAR models) use machine learning to predict toxicity and metabolism before expensive lab tests.",
    ref:  'Zhang et al. (2025) — Property-based screening; Editors, J. Med. Chem. (2025) — QSAR/ADMET sections'
  },
  {
    text: 'After filtering, the best-scoring molecules become lead candidates. Molecular docking simulates how each molecule fits a target protein. AI-driven generative models can now design entirely new molecules optimised for a target — a major shift in how drug discovery works.',
    ref:  'Editors, J. Med. Chem. (2025) — Generative molecular design; AlphaFold protein modelling'
  }
];

let _activeStep = null;

function initPipeline() {
  document.querySelectorAll('.pipe-step').forEach(el => {
    el.addEventListener('click', () => {
      const i      = parseInt(el.dataset.step);
      const detail = document.getElementById('pipe-detail');
      if (_activeStep === i) {
        detail.classList.remove('visible');
        el.classList.remove('active');
        _activeStep = null;
        return;
      }
      document.querySelectorAll('.pipe-step').forEach(s => s.classList.remove('active'));
      el.classList.add('active');
      document.getElementById('pipe-detail-text').textContent = PIPELINE[i].text;
      document.getElementById('pipe-detail-ref').textContent  = PIPELINE[i].ref;
      detail.classList.add('visible');
      _activeStep = i;
    });
  });
}

// ── Quick tags ────────────────────────────────────────────────────
function initQuickTags() {
  const wrap = document.getElementById('quick-tags');
  if (!wrap) return;
  wrap.innerHTML = QUICK_SEARCHES.map(q =>
    `<span class="tag" onclick="quickSearch('${q}')">${q}</span>`
  ).join('');
}

// ── Search ────────────────────────────────────────────────────────
window.quickSearch = (term) => {
  document.getElementById('query').value = term;
  doSearch();
};

window.doSearch = doSearch;

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('query')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') doSearch();
  });
});

async function doSearch() {
  const q   = document.getElementById('query').value.trim();
  if (!q) return;

  const btn = document.getElementById('search-btn');
  btn.disabled = true;
  document.getElementById('results-section').style.display = 'none';

  try {
    const { molecules: raw, source } = await searchChEMBL(q, msg => statusLoading('status', msg));

    // Show a small disclosure banner when we fell back to Open Targets.
    const banner = document.getElementById('fallback-banner');
    if (banner) banner.style.display = (source === 'opentargets' && raw.length) ? 'block' : 'none';

    if (!raw.length) {
      statusError('status', `No compounds found for "<strong>${q}</strong>". ChEMBL uses specific disease terms — try a broader word like "cancer" instead of "lung cancer", or a gene name like "KRAS".`);
      btn.disabled = false;
      return;
    }

    const molecules = raw.slice(0, MAX_RESULTS).map(m => {
      const props = extractProps(m);
      props.lipinski = lipinskiCheck(props.mw, props.logp, props.hbd, props.hba);
      return props;
    });

    renderResults(molecules, q);
    document.getElementById('status').className = 'status-bar';
    document.getElementById('status').innerHTML = '';

  } catch (err) {
    console.error('[discovery] search failed:', err);
    const hint = err && err.status
      ? `ChEMBL is returning HTTP ${err.status} and the fallback sources also failed. Try again in a minute.`
      : 'Could not reach ChEMBL or the fallback sources. Check your internet connection.';
    statusError('status', hint);
  }
  btn.disabled = false;
}

// ── Results ───────────────────────────────────────────────────────
function renderResults(molecules, query) {
  const pass = molecules.filter(m => m.lipinski.pass).length;
  const fail = molecules.length - pass;

  // Summary stats
  document.getElementById('stat-total').textContent = molecules.length;
  document.getElementById('stat-pass').textContent  = pass;
  document.getElementById('stat-fail').textContent  = fail;
  document.getElementById('results-query').textContent = `"${query}"`;

  // Annotation
  const pct = Math.round((pass / molecules.length) * 100);
  document.getElementById('results-annotation').innerHTML =
    `<span class="annotation-icon">ℹ️</span>
     <span><strong>${pct}% of compounds pass</strong> Lipinski's Rule of 5, meaning they are predicted to be orally bioavailable as drugs.
     ${fail > 0 ? `The ${fail} failing compound${fail > 1 ? 's' : ''} may still be useful as injectable drugs or research tools — injectable drugs like insulin are exempt from this rule.` : 'All compounds pass, suggesting this is a well-studied chemical space for oral drug development.'}</span>`;

  // Chart
  renderChart(molecules);

  // Table
  const tbody = document.getElementById('results-body');
  tbody.innerHTML = molecules.map((m, i) => {
    const { mw, logp, hbd, hba, lipinski } = m;
    return `
      <tr onclick="openRow(${i})">
        <td>
          <div class="mol-name">${m.name}</div>
          <div class="mol-id">${m.id}</div>
          <div class="mol-hint">Click to view 2D structure →</div>
        </td>
        <td><span class="prop-val ${isOver('MW', mw) ? 'prop-over' : ''}">${mw !== null ? mw.toFixed(1) + ' Da' : '—'}</span></td>
        <td><span class="prop-val ${isOver('LOGP', logp) ? 'prop-over' : ''}">${fmt(logp)}</span></td>
        <td><span class="prop-val ${isOver('HBD', hbd) ? 'prop-over' : ''}">${hbd !== null ? hbd : '—'}</span></td>
        <td><span class="prop-val ${isOver('HBA', hba) ? 'prop-over' : ''}">${hba !== null ? hba : '—'}</span></td>
        <td><span class="verdict ${lipinski.pass ? 'pass' : 'fail'}">
          ${lipinski.pass ? '✓ Pass' : `✗ Fail (${lipinski.violations})`}
        </span></td>
      </tr>`;
  }).join('');

  // Store for modal
  window._molecules = molecules;
  document.getElementById('results-section').style.display = 'flex';
  document.getElementById('results-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

window.openRow = (i) => openMoleculeModal(window._molecules[i]);

// ── Chart.js scatter plot ─────────────────────────────────────────
let _chart = null;

function renderChart(molecules) {
  const ctx = document.getElementById('scatter-canvas').getContext('2d');
  if (_chart) { _chart.destroy(); _chart = null; }

  const inBounds  = molecules.filter(m => m.logp !== null && m.mw !== null && m.mw <= 650);
  const outliers  = molecules.filter(m => m.logp !== null && m.mw !== null && m.mw > 650);

  const passData  = inBounds.filter(m => m.lipinski.pass).map(m => ({ x: m.logp, y: m.mw, name: m.name, id: m.id, mol: m }));
  const failData  = inBounds.filter(m => !m.lipinski.pass).map(m => ({ x: m.logp, y: m.mw, name: m.name, id: m.id, mol: m }));

  _chart = new Chart(ctx, {
    type: 'scatter',
    data: {
      datasets: [
        {
          label: 'Passes Lipinski',
          data: passData,
          backgroundColor: 'rgba(5,150,105,0.75)',
          borderColor: 'rgba(5,150,105,0.9)',
          pointRadius: 7,
          pointHoverRadius: 9,
        },
        {
          label: 'Fails Lipinski',
          data: failData,
          backgroundColor: 'rgba(220,38,38,0.75)',
          borderColor: 'rgba(220,38,38,0.9)',
          pointRadius: 7,
          pointHoverRadius: 9,
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      onClick: (evt, elements) => {
        if (elements.length > 0) {
          const el  = elements[0];
          const mol = _chart.data.datasets[el.datasetIndex].data[el.index].mol;
          if (mol) openMoleculeModal(mol);
        }
      },
      plugins: {
        legend: {
          position: 'top',
          align: 'start',
          labels: {
            font: { family: 'Inter', size: 12 },
            color: '#64748B',
            boxWidth: 10,
            boxHeight: 10,
            usePointStyle: true,
            pointStyle: 'circle',
            padding: 16,
          }
        },
        tooltip: {
          backgroundColor: '#fff',
          borderColor: '#E4E7EC',
          borderWidth: 1,
          titleColor: '#0F172A',
          bodyColor: '#64748B',
          padding: 12,
          callbacks: {
            title: items => items[0].raw.name,
            label: item => {
              const d = item.raw;
              return [`ID: ${d.id}`, `MW: ${d.y.toFixed(1)} Da`, `logP: ${d.x.toFixed(2)}`];
            }
          }
        },
        annotation: {
          annotations: {
            zoneBox: {
              type: 'box',
              xMin: -Infinity,
              xMax: 5,
              yMin: 0,
              yMax: 500,
              backgroundColor: 'rgba(37,99,235,0.04)',
              borderWidth: 0,
            },
            lineX: {
              type: 'line',
              xMin: 5, xMax: 5,
              borderColor: 'rgba(37,99,235,0.3)',
              borderWidth: 1.5,
              borderDash: [4, 4],
              label: {
                display: true,
                content: 'logP = 5',
                position: 'start',
                font: { family: 'JetBrains Mono', size: 10 },
                color: 'rgba(37,99,235,0.6)',
                backgroundColor: 'transparent',
              }
            },
            lineY: {
              type: 'line',
              yMin: 500, yMax: 500,
              borderColor: 'rgba(37,99,235,0.3)',
              borderWidth: 1.5,
              borderDash: [4, 4],
              label: {
                display: true,
                content: 'MW = 500 Da',
                position: 'end',
                font: { family: 'JetBrains Mono', size: 10 },
                color: 'rgba(37,99,235,0.6)',
                backgroundColor: 'transparent',
              }
            }
          }
        }
      },
      scales: {
        x: {
          title: {
            display: true,
            text: 'logP (lipophilicity)',
            font: { family: 'Inter', size: 12 },
            color: '#94A3B8',
            padding: { top: 8 }
          },
          grid: { color: '#F0F2F5', borderColor: '#E4E7EC' },
          ticks: { font: { family: 'JetBrains Mono', size: 11 }, color: '#94A3B8' }
        },
        y: {
          title: {
            display: true,
            text: 'Molecular Weight (Da)',
            font: { family: 'Inter', size: 12 },
            color: '#94A3B8',
            padding: { bottom: 8 }
          },
          grid: { color: '#F0F2F5', borderColor: '#E4E7EC' },
          ticks: { font: { family: 'JetBrains Mono', size: 11 }, color: '#94A3B8' },
          max: 650,
        }
      }
    }
  });

  // Show outlier note if needed
  const note = document.getElementById('chart-outlier-note');
  if (outliers.length > 0) {
    note.style.display = 'block';
    note.innerHTML = `<span class="annotation-icon">📌</span> <span>${outliers.length} compound${outliers.length > 1 ? 's' : ''} not shown (MW > 650 Da): ${outliers.map(m => m.name).join(', ')}. These are large biologics — proteins or peptides — which are typically administered by injection, not orally.</span>`;
  } else {
    note.style.display = 'none';
  }
}

// ── Boot ──────────────────────────────────────────────────────────
initPipeline();
initModal();
initQuickTags();
