// genomics.js — Personalized Therapeutics / Pharmacogenomics page
// Data sourced from PharmGKB clinical guidelines: https://www.pharmgkb.org

// Register Chart.js annotation plugin
Chart.register(window['chartjs-plugin-annotation']);

// ── Data ──────────────────────────────────────────────────────────
const DRUGS = [
  {
    id: 'warfarin', name: 'Warfarin', class: 'Anticoagulant', gene: 'CYP2C9 / VKORC1',
    use: 'Prevention of blood clots and stroke',
    what: 'Warfarin prevents blood clotting by blocking vitamin K recycling. It requires precise dosing — too little leaves patients at risk of clots, too much causes dangerous bleeding.',
    why:  'CYP2C9 breaks down warfarin in the liver. Variants that slow this enzyme cause the drug to accumulate, raising bleeding risk. VKORC1 variants affect drug sensitivity directly.',
    metabolisers: {
      poor:         { label: 'Poor',         variant: 'CYP2C9 *2/*3 (reduced function)', exposure: 90, effect: 'Warfarin breaks down very slowly and accumulates. Significantly elevated bleeding risk at standard doses.', recommendation: 'Reduce starting dose by 20–50%. Monitor INR closely and frequently.', risk: 'high' },
      intermediate: { label: 'Intermediate', variant: 'CYP2C9 *1/*2 or *1/*3',          exposure: 60, effect: 'Warfarin clearance is moderately reduced. Elevated drug levels and bleeding risk compared to normal metabolisers.', recommendation: 'Use a modestly reduced starting dose. Increase INR monitoring during initiation.', risk: 'moderate' },
      normal:       { label: 'Normal',       variant: 'CYP2C9 *1/*1 (wild-type)',        exposure: 40, effect: 'Warfarin is metabolised at the expected rate. Standard dosing produces therapeutic anticoagulation.', recommendation: 'Use standard weight- and indication-based dosing with routine INR monitoring.', risk: 'low' },
      rapid:        { label: 'Rapid',        variant: 'CYP2C9 increased-function (rare)', exposure: 20, effect: 'Warfarin is cleared more quickly. Standard doses may produce sub-therapeutic anticoagulation and thrombotic risk.', recommendation: 'Consider a higher starting dose with careful INR monitoring.', risk: 'moderate' },
    }
  },
  {
    id: 'codeine', name: 'Codeine', class: 'Opioid Analgesic', gene: 'CYP2D6',
    use: 'Pain relief and cough suppression',
    what: 'Codeine is a prodrug — it has no analgesic effect itself. It must be converted to morphine by CYP2D6 in the liver to relieve pain.',
    why:  'CYP2D6 activity determines how much morphine is produced. Too little means no effect; too much (ultrarapid) means toxic morphine levels. This is one of the clearest pharmacogenomic examples in clinical practice.',
    metabolisers: {
      poor:         { label: 'Poor',         variant: 'CYP2D6 *3, *4, *5, *6 (null alleles)',   exposure: 5,  effect: 'Codeine cannot be converted to morphine. The drug has no analgesic effect. Patients receive no pain relief.', recommendation: 'Avoid codeine. Use an alternative not dependent on CYP2D6 (e.g. a non-opioid or oxycodone).', risk: 'moderate' },
      intermediate: { label: 'Intermediate', variant: 'CYP2D6 reduced-function heterozygous',   exposure: 30, effect: 'Reduced morphine production. Analgesic effect is lower than expected.', recommendation: 'Use with caution. If pain relief is inadequate, switch to an alternative analgesic.', risk: 'low' },
      normal:       { label: 'Normal',       variant: 'CYP2D6 *1/*1 (wild-type)',               exposure: 55, effect: 'Codeine is converted to morphine at the normal rate. Expected analgesic effect.', recommendation: 'Standard dosing. Monitor for typical opioid side effects.', risk: 'low' },
      rapid:        { label: 'Ultrarapid',   variant: 'CYP2D6 gene duplication (*1×N, *2×N)',   exposure: 95, effect: 'Extremely rapid conversion to morphine. Even standard doses can cause life-threatening respiratory depression. Deaths have been reported.', recommendation: 'CONTRAINDICATED. Do not use codeine. This is an FDA black-box warning. Use a non-CYP2D6-dependent analgesic.', risk: 'high' },
    }
  },
  {
    id: 'clopidogrel', name: 'Clopidogrel', class: 'Antiplatelet', gene: 'CYP2C19',
    use: 'Prevention of heart attack and stroke in high-risk patients',
    what: 'Clopidogrel prevents platelets from clumping together, reducing the risk of clots after a heart attack or stent placement. Like codeine, it is a prodrug requiring metabolic activation.',
    why:  'CYP2C19 converts clopidogrel to its active metabolite. Without this activation, platelet inhibition is minimal and patients remain unprotected — a major concern in patients with coronary stents.',
    metabolisers: {
      poor:         { label: 'Poor',         variant: 'CYP2C19 *2/*2, *2/*3 or *3/*3',    exposure: 10, effect: 'Almost no active metabolite is produced. Platelet inhibition is minimal, leaving patients at high risk of clots and stent thrombosis.', recommendation: 'Avoid clopidogrel. Use prasugrel or ticagrelor — alternatives not dependent on CYP2C19.', risk: 'high' },
      intermediate: { label: 'Intermediate', variant: 'CYP2C19 *1/*2 or *1/*3',           exposure: 35, effect: 'Reduced conversion to active metabolite. Platelet inhibition is lower than normal, potentially increasing cardiovascular risk.', recommendation: 'Consider an alternative antiplatelet in high-risk patients. Platelet function monitoring may be warranted.', risk: 'moderate' },
      normal:       { label: 'Normal',       variant: 'CYP2C19 *1/*1 (wild-type)',         exposure: 55, effect: 'Clopidogrel is activated at the expected rate. Standard antiplatelet effect is achieved.', recommendation: 'Standard dosing. Routine clinical monitoring applies.', risk: 'low' },
      rapid:        { label: 'Rapid',        variant: 'CYP2C19 *17/*17 or *1/*17',         exposure: 70, effect: 'Greater platelet inhibition due to faster activation. May increase bleeding risk, though evidence is less established.', recommendation: 'No dose adjustment required per current guidelines. Be aware of potentially elevated bleeding risk.', risk: 'low' },
    }
  },
  {
    id: 'simvastatin', name: 'Simvastatin', class: 'Statin', gene: 'SLCO1B1',
    use: 'Reduction of LDL cholesterol and cardiovascular risk',
    what: 'Simvastatin is a widely used cholesterol-lowering drug that works in the liver. It needs to be taken up into liver cells to work — and to avoid building up in the bloodstream.',
    why:  'SLCO1B1 encodes a transporter that moves simvastatin from the blood into liver cells. Variants that impair this transporter leave simvastatin in the blood, dramatically raising myopathy (muscle damage) risk.',
    metabolisers: {
      poor:         { label: 'Decreased',    variant: 'SLCO1B1 *5/*5 or *15/*15 (c.521TT)', exposure: 85, effect: 'Hepatic uptake is severely impaired. Simvastatin accumulates in the blood, greatly increasing risk of myopathy and potentially fatal rhabdomyolysis.', recommendation: 'Use lowest effective dose or switch to rosuvastatin, pravastatin, or fluvastatin (less SLCO1B1-sensitive).', risk: 'high' },
      intermediate: { label: 'Intermediate', variant: 'SLCO1B1 *1/*5 or *1/*15 (c.521TC)', exposure: 60, effect: 'Moderately impaired hepatic uptake. Myopathy risk is increased, particularly at higher doses.', recommendation: 'Avoid simvastatin doses above 40 mg/day. Consider switching to a less affected statin if high-intensity therapy is needed.', risk: 'moderate' },
      normal:       { label: 'Normal',       variant: 'SLCO1B1 *1/*1 (c.521CC)',            exposure: 35, effect: 'Simvastatin is taken into the liver at a normal rate. Standard statin effect with expected tolerability.', recommendation: 'Standard dosing per lipid management guidelines.', risk: 'low' },
      rapid:        { label: 'Increased',    variant: 'SLCO1B1 increased-function variants', exposure: 20, effect: 'Enhanced hepatic uptake may reduce systemic exposure slightly. Clinical significance not well established.', recommendation: 'No adjustment required based on current evidence.', risk: 'low' },
    }
  },
  {
    id: 'tamoxifen', name: 'Tamoxifen', class: 'Breast Cancer Treatment', gene: 'CYP2D6',
    use: 'Hormone receptor-positive breast cancer treatment and prevention',
    what: 'Tamoxifen is one of the most important drugs in breast cancer treatment. It blocks oestrogen receptors in breast tissue. However, its main active metabolite — endoxifen — is far more potent and is what drives its therapeutic effect.',
    why:  'CYP2D6 produces endoxifen from tamoxifen. Poor metabolisers generate very little endoxifen, potentially compromising cancer treatment outcomes. This is an area of active clinical research.',
    metabolisers: {
      poor:         { label: 'Poor',         variant: 'CYP2D6 *3, *4, *5, *6 (null alleles)', exposure: 10, effect: 'Very low endoxifen levels. The primary active metabolite is largely absent, potentially reducing anti-tumour efficacy and increasing recurrence risk.', recommendation: 'Consider switching to an aromatase inhibitor (anastrozole, letrozole) in postmenopausal patients. Discuss with oncology team.', risk: 'high' },
      intermediate: { label: 'Intermediate', variant: 'CYP2D6 reduced-function heterozygous',  exposure: 35, effect: 'Reduced endoxifen levels. Some efficacy is preserved but may be suboptimal.', recommendation: 'Avoid concurrent CYP2D6 inhibitors (e.g. paroxetine, fluoxetine). Monitor treatment response carefully.', risk: 'moderate' },
      normal:       { label: 'Normal',       variant: 'CYP2D6 *1/*1 (wild-type)',               exposure: 60, effect: 'Tamoxifen is efficiently converted to endoxifen at therapeutic concentrations. Expected anti-tumour efficacy.', recommendation: 'Standard tamoxifen dosing. Avoid concurrent CYP2D6 inhibitors to maintain endoxifen levels.', risk: 'low' },
      rapid:        { label: 'Ultrarapid',   variant: 'CYP2D6 gene duplication',                exposure: 85, effect: 'Higher endoxifen levels are produced. Generally associated with better treatment outcomes. Does not typically cause harm at standard doses.', recommendation: 'Standard dosing is appropriate. No adjustment required.', risk: 'low' },
    }
  },
  {
    id: 'fluorouracil', name: 'Fluorouracil (5-FU)', class: 'Chemotherapy', gene: 'DPYD',
    use: 'Treatment of colorectal, breast, and other cancers',
    what: 'Fluorouracil (5-FU) is a cornerstone of cancer chemotherapy used in colorectal, breast, and other cancers. It works by interfering with DNA synthesis in rapidly dividing cells.',
    why:  'DPYD encodes dihydropyrimidine dehydrogenase, which breaks down 5-FU. Without this enzyme, 5-FU accumulates to toxic levels. DPYD testing before chemotherapy is now recommended across European oncology guidelines.',
    metabolisers: {
      poor:         { label: 'DPD Deficient', variant: 'DPYD *2A, *13 homozygous',          exposure: 95, effect: 'Fluorouracil cannot be cleared and accumulates to toxic levels. Risk of life-threatening mucositis, diarrhoea, neutropenia, and neurotoxicity. Fatalities have occurred.', recommendation: 'CONTRAINDICATED at standard doses. Use an alternative chemotherapy agent or drastically reduce dose (≥50%) under specialist supervision only.', risk: 'high' },
      intermediate: { label: 'Intermediate',  variant: 'DPYD *2A, *13 or c.2846A>T heterozygous', exposure: 65, effect: 'Partial DPD deficiency leads to elevated 5-FU levels. Risk of severe toxicity is substantially increased.', recommendation: 'Reduce starting dose by 25–50% based on specific variant. DPYD genotyping before treatment is now recommended in European guidelines.', risk: 'high' },
      normal:       { label: 'Normal',         variant: 'DPYD *1/*1 (wild-type)',            exposure: 40, effect: 'Fluorouracil is metabolised at the expected rate. Standard toxicity profile.', recommendation: 'Standard dosing based on body surface area. Routine oncology monitoring per protocol.', risk: 'low' },
      rapid:        { label: 'High Activity',  variant: 'No reduced-function DPYD variants', exposure: 30, effect: 'No evidence of increased toxicity risk from DPYD variants. Standard pharmacokinetics expected.', recommendation: 'Standard dosing is appropriate. Routine oncology monitoring.', risk: 'low' },
    }
  },
];

const MET_KEYS = ['poor', 'intermediate', 'normal', 'rapid'];
const MET_DISPLAY = {
  poor:         { label: 'Poor',         sub: 'Reduced/absent enzyme activity' },
  intermediate: { label: 'Intermediate', sub: 'Partially reduced activity' },
  normal:       { label: 'Normal',       sub: 'Standard enzyme activity' },
  rapid:        { label: 'Rapid/Ultra',  sub: 'Increased enzyme activity' },
};

// ── State ─────────────────────────────────────────────────────────
let _drug = null;
let _met  = null;
let _chart = null;

// ── Init ──────────────────────────────────────────────────────────
function init() {
  _buildDrugList();
  _buildMetButtons();
}

function _buildDrugList() {
  document.getElementById('drug-list').innerHTML = DRUGS.map(d => `
    <div class="pgx-drug-item" data-id="${d.id}" onclick="selectDrug('${d.id}')">
      <div class="pgx-drug-name">${d.name}</div>
      <div class="pgx-drug-class">${d.class}</div>
      <div class="pgx-drug-gene">${d.gene}</div>
    </div>
  `).join('');
}

function _buildMetButtons() {
  document.getElementById('met-grid').innerHTML = MET_KEYS.map(k => `
    <button class="met-btn" data-met="${k}" onclick="selectMet('${k}')">
      <div class="met-btn-name">${MET_DISPLAY[k].label}</div>
      <div class="met-btn-sub">${MET_DISPLAY[k].sub}</div>
    </button>
  `).join('');
}

// ── Selection ─────────────────────────────────────────────────────
window.selectDrug = (id) => {
  _drug = DRUGS.find(d => d.id === id);
  _met  = null;
  document.querySelectorAll('.pgx-drug-item').forEach(el => el.classList.toggle('active', el.dataset.id === id));
  document.querySelectorAll('.met-btn').forEach(el => el.classList.remove('active'));
  document.getElementById('pgx-result').classList.remove('visible');
  _updateDrugInfo();
};

window.selectMet = (met) => {
  _met = met;
  document.querySelectorAll('.met-btn').forEach(el => el.classList.toggle('active', el.dataset.met === met));
  _render();
};

function _updateDrugInfo() {
  if (!_drug) return;
  document.getElementById('drug-info-name').textContent  = _drug.name;
  document.getElementById('drug-info-class').textContent = _drug.class;
  document.getElementById('drug-info-gene').innerHTML    = `<span class="gene-tag">${_drug.gene}</span>`;
  document.getElementById('drug-info-use').textContent   = _drug.use;
  document.getElementById('drug-info-what').textContent  = _drug.what;
  document.getElementById('drug-info-why').textContent   = _drug.why;
  document.getElementById('drug-info-card').style.display = 'block';
}

// ── Render result ─────────────────────────────────────────────────
function _render() {
  if (!_drug || !_met) return;
  const data = _drug.metabolisers[_met];
  if (!data) return;

  const riskLabel = { low: 'Low Risk', moderate: 'Moderate Risk', high: 'High Risk' }[data.risk];

  document.getElementById('pgx-placeholder').style.display = 'none';
  const card = document.getElementById('pgx-result');
  card.classList.add('visible');

  document.getElementById('pgx-result-drug').textContent  = _drug.name;
  document.getElementById('pgx-result-met').textContent   = data.label + ' Metaboliser';
  document.getElementById('pgx-risk-pill').textContent    = riskLabel;
  document.getElementById('pgx-risk-pill').className      = `risk-pill risk-${data.risk}`;
  document.getElementById('pgx-gene-tag').textContent     = _drug.gene;
  document.getElementById('pgx-variant').textContent      = data.variant;
  document.getElementById('pgx-effect').textContent       = data.effect;
  document.getElementById('pgx-recommendation').textContent = data.recommendation;

  _renderChart(data);
}

// ── Chart.js bar chart — exposure across metaboliser types ────────
function _renderChart(currentData) {
  const ctx = document.getElementById('pgx-chart').getContext('2d');
  if (_chart) { _chart.destroy(); _chart = null; }

  const labels = MET_KEYS.map(k => _drug.metabolisers[k].label);
  const values = MET_KEYS.map(k => _drug.metabolisers[k].exposure);
  const risks  = MET_KEYS.map(k => _drug.metabolisers[k].risk);
  const colors = risks.map(r => ({
    high:     'rgba(220,38,38,0.75)',
    moderate: 'rgba(217,119,6,0.75)',
    low:      'rgba(5,150,105,0.75)',
  }[r]));
  const borders = risks.map(r => ({
    high:     'rgba(220,38,38,1)',
    moderate: 'rgba(217,119,6,1)',
    low:      'rgba(5,150,105,1)',
  }[r]));

  // Highlight selected bar
  const selectedIdx = MET_KEYS.indexOf(_met);
  const alphas = colors.map((c, i) => i === selectedIdx ? c : c.replace('0.75', '0.3'));

  _chart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Relative Drug Exposure (%)',
        data: values,
        backgroundColor: alphas,
        borderColor: borders,
        borderWidth: 2,
        borderRadius: 4,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#fff',
          borderColor: '#E4E7EC',
          borderWidth: 1,
          titleColor: '#0F172A',
          bodyColor: '#64748B',
          padding: 10,
          callbacks: {
            label: item => `Relative exposure: ${item.raw}%`,
            afterLabel: item => {
              const k = MET_KEYS[item.dataIndex];
              return _drug.metabolisers[k].variant;
            }
          }
        },
        annotation: {
          annotations: {
            safeLine: {
              type: 'line',
              yMin: 50, yMax: 50,
              borderColor: 'rgba(37,99,235,0.3)',
              borderWidth: 1.5,
              borderDash: [4, 4],
              label: {
                display: true,
                content: 'Normal exposure',
                position: 'end',
                font: { family: 'JetBrains Mono', size: 10 },
                color: 'rgba(37,99,235,0.7)',
                backgroundColor: 'transparent',
              }
            }
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { font: { family: 'Inter', size: 12 }, color: '#64748B' }
        },
        y: {
          title: {
            display: true,
            text: 'Relative Drug Exposure (%)',
            font: { family: 'Inter', size: 12 },
            color: '#94A3B8',
          },
          min: 0, max: 100,
          grid: { color: '#F0F2F5' },
          ticks: { font: { family: 'JetBrains Mono', size: 11 }, color: '#94A3B8', callback: v => v + '%' }
        }
      }
    }
  });
}

init();
