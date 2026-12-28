'use strict';

const $ = (id) => document.getElementById(id);
const STORAGE_KEY = 'shivamTradersPerformaInvoices_v2';
const SETTINGS_KEY = 'shivamTradersInvoiceSettings_v2';

const inputIds = [
  'invoiceType','quoteNo','quoteDate','hsn','sellerName','sellerAddress','sellerMobile','sellerEmail',
  'buyerName','buyerAddress','contactPerson','buyerMobile','buyerGst','freightAmount','dutyRate',
  'dutyOverride','clearingAmount','cgstRate','sgstRate','roundOff','bankAccountName','bankName',
  'bankAccountNumber','bankIfsc','bankBranch','sellerCity','iecNumber','sellerPan','sellerGst'
];

let machines = [];
let terms = [];

const textValue = (id) => $(id).value.trim();
const numberValue = (id) => {
  const value = Number($(id).value);
  return Number.isFinite(value) ? value : 0;
};
const escapeHtml = (value) => String(value ?? '').replace(/[&<>\"']/g, (char) => ({
  '&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'
}[char]));
const currency = (value) => '₹' + (Number(value) || 0).toLocaleString('en-IN', {
  minimumFractionDigits: 2, maximumFractionDigits: 2
});
const setText = (id, value) => { $(id).textContent = value ?? ''; };

function amountInWords(amount) {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen',
    'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  function underThousand(n) {
    let out = '';
    if (n >= 100) {
      out += ones[Math.floor(n / 100)] + ' Hundred';
      n %= 100;
      if (n) out += ' ';
    }
    if (n >= 20) {
      out += tens[Math.floor(n / 10)];
      if (n % 10) out += ' ' + ones[n % 10];
    } else if (n > 0) out += ones[n];
    return out;
  }
  let n = Math.round(Math.abs(Number(amount) || 0));
  if (n === 0) return 'Zero Rupees Only';
  const parts = [];
  const units = [[10000000, 'Crore'], [100000, 'Lakh'], [1000, 'Thousand'], [1, '']];
  for (const [value, label] of units) {
    const quotient = Math.floor(n / value);
    if (quotient) {
      parts.push(underThousand(quotient) + (label ? ' ' + label : ''));
      n %= value;
    }
  }
  return parts.join(' ') + ' Rupees Only';
}

function makeId() {
  return 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function addMachine(data = {}) {
  machines.push({
    id: makeId(),
    model: data.model || '',
    description: data.description || '',
    quantity: data.quantity ?? 1,
    fobUsd: data.fobUsd ?? 0,
    exchangeRate: data.exchangeRate ?? 0
  });
  renderMachineEditor();
  updatePreview();
}

function renderMachineEditor() {
  $('machineEditor').innerHTML = machines.map((machine, index) => `
    <div class="machine-card" data-machine-id="${machine.id}">
      <div class="machine-card-head">
        <strong>Machine / Product ${index + 1}</strong>
        <button type="button" class="remove-button" data-action="remove-machine" data-id="${machine.id}">Remove</button>
      </div>
      <div class="machine-fields">
        <label>Model no.<input data-machine-field="model" data-id="${machine.id}" value="${escapeHtml(machine.model)}"></label>
        <label>Quantity<input type="number" min="0" step="1" data-machine-field="quantity" data-id="${machine.id}" value="${machine.quantity}"></label>
        <label class="wide">Description<textarea rows="3" data-machine-field="description" data-id="${machine.id}">${escapeHtml(machine.description)}</textarea></label>
        <label>FOB price (USD)<input type="number" min="0" step="0.01" data-machine-field="fobUsd" data-id="${machine.id}" value="${machine.fobUsd}"></label>
        <label>Exchange rate (₹ / USD)<input type="number" min="0" step="0.01" data-machine-field="exchangeRate" data-id="${machine.id}" value="${machine.exchangeRate}"></label>
      </div>
    </div>`).join('');
}

function addTerm(data = {}) {
  terms.push({ id: makeId(), label: data.label || '', value: data.value || '' });
  renderTermsEditor();
  updatePreview();
}

function renderTermsEditor() {
  $('termsEditor').innerHTML = terms.map((term, index) => `
    <div class="term-card">
      <label>Term heading<input data-term-field="label" data-id="${term.id}" value="${escapeHtml(term.label)}"></label>
      <label>Term details<input data-term-field="value" data-id="${term.id}" value="${escapeHtml(term.value)}"></label>
      <button type="button" class="remove-button" data-action="remove-term" data-id="${term.id}">Remove</button>
    </div>`).join('');
}

function calculate() {
  const itemRows = machines.map((machine) => {
    const unitInr = (Number(machine.fobUsd) || 0) * (Number(machine.exchangeRate) || 0);
    return { machine, unitInr, lineTotal: unitInr * (Number(machine.quantity) || 0) };
  });
  const machineTotal = itemRows.reduce((sum, row) => sum + row.lineTotal, 0);
  const freight = numberValue('freightAmount');
  const dutyOverride = $('dutyOverride').value.trim();
  const duty = dutyOverride !== ''
    ? numberValue('dutyOverride')
    : (machineTotal + freight) * numberValue('dutyRate') / 100;
  const clearing = numberValue('clearingAmount');
  const subtotal = machineTotal + freight + duty + clearing;
  const isGst = textValue('invoiceType') === 'GST';
  const cgst = isGst ? subtotal * numberValue('cgstRate') / 100 : 0;
  const sgst = isGst ? subtotal * numberValue('sgstRate') / 100 : 0;
  const roundOff = numberValue('roundOff');
  const grandTotal = subtotal + cgst + sgst + roundOff;
  return { itemRows, machineTotal, freight, duty, clearing, subtotal, isGst, cgst, sgst, roundOff, grandTotal };
}

function renderPreview() {
  const sellerName = textValue('sellerName');
  setText('previewSellerHeading', sellerName.replace(/^M\/S\.\s*/i, ''));
  setText('previewForCompany', 'For ' + sellerName.replace(/^M\/S\.\s*/i, ''));
  setText('previewQuoteNo', textValue('quoteNo'));
  setText('previewQuoteDate', formatDate(textValue('quoteDate')));
  setText('previewSellerDetails', [
    sellerName, textValue('sellerAddress'),
    textValue('sellerMobile') ? 'MOB. NO.: ' + textValue('sellerMobile') : '',
    textValue('sellerEmail') ? 'EMAIL: ' + textValue('sellerEmail') : ''
  ].filter(Boolean).join('\n'));
  setText('previewBuyerName', textValue('buyerName'));
  setText('previewBuyerAddress', textValue('buyerAddress'));
  setText('previewContact', textValue('contactPerson'));
  setText('previewBuyerMobile', textValue('buyerMobile'));
  setText('previewBuyerGst', textValue('buyerGst'));
  setText('previewHsn', textValue('hsn'));

  const result = calculate();
  $('previewMachineRows').innerHTML = result.itemRows.map(({ machine, unitInr, lineTotal }) => `
    <tr>
      <td>${escapeHtml(machine.model)}</td>
      <td class="multiline">${escapeHtml(machine.description)}${machine.fobUsd || machine.exchangeRate ? `\\n(FOB $${Number(machine.fobUsd).toLocaleString('en-IN')} × ₹${Number(machine.exchangeRate).toLocaleString('en-IN')})` : ''}</td>
      <td class="align-center">${Number(machine.quantity) || 0}</td>
      <td class="align-right">${currency(unitInr)}</td>
      <td class="align-right">${currency(lineTotal)}</td>
    </tr>`).join('') || '<tr><td colspan="5" class="empty-row">No machine or product added.</td></tr>';
  setText('previewMachineTotal', currency(result.machineTotal));

  const bankMap = {
    previewBankAccountName:'bankAccountName', previewBankName:'bankName',
    previewBankAccountNumber:'bankAccountNumber', previewBankIfsc:'bankIfsc',
    previewBankBranch:'bankBranch', previewSellerCity:'sellerCity',
    previewIec:'iecNumber', previewPan:'sellerPan', previewSellerGst:'sellerGst'
  };
  Object.entries(bankMap).forEach(([previewId, inputId]) => setText(previewId, textValue(inputId)));

  const totalRows = [
    ['FREIGHT', result.freight],
    [`CUSTOM DUTY (${numberValue('dutyRate')}%)`, result.duty],
    ['CLEARING / TRANSPORT', result.clearing],
    ['SUB TOTAL', result.subtotal]
  ];
  if (result.isGst) {
    totalRows.push([`CGST (${numberValue('cgstRate')}%)`, result.cgst]);
    totalRows.push([`SGST (${numberValue('sgstRate')}%)`, result.sgst]);
  }
  if (result.roundOff !== 0) totalRows.push(['ROUND OFF', result.roundOff]);
  totalRows.push(['GRAND TOTAL', result.grandTotal]);
  $('previewTotals').innerHTML = totalRows.map(([label, value]) => `
    <tr class="${label === 'GRAND TOTAL' ? 'grand-total' : ''}">
      <td>${escapeHtml(label)}</td><td>${currency(value)}</td>
    </tr>`).join('');

  setText('previewAmountWords', amountInWords(result.grandTotal));
  $('previewTerms').innerHTML = terms.map((term, index) => `
    <div class="printed-term"><span>${index + 1}. ${escapeHtml(term.label)}</span><span>${escapeHtml(term.value)}</span></div>`).join('');
}

function formatDate(value) {
  if (!value) return '';
  const parts = value.split('-');
  return parts.length === 3 ? `${parts[2]}-${parts[1]}-${parts[0]}` : value;
}

function updatePreview() {
  renderPreview();
}

function collectData() {
  const values = {};
  inputIds.forEach((id) => { values[id] = $(id).value; });
  return { values, machines, terms, updatedAt: new Date().toISOString() };
}

function applyData(data) {
  if (!data || typeof data !== 'object') return;
  if (data.values) {
    Object.entries(data.values).forEach(([id, value]) => {
      if ($(id)) $(id).value = value;
    });
  }
  machines = Array.isArray(data.machines) ? data.machines : [];
  terms = Array.isArray(data.terms) ? data.terms : [];
  renderMachineEditor();
  renderTermsEditor();
  updatePreview();
}

function readSavedInvoices() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); }
  catch (error) { console.error(error); return {}; }
}

function saveDraft() {
  const data = collectData();
  const key = textValue('quoteNo') || `Draft ${new Date().toLocaleString()}`;
  const saved = readSavedInvoices();
  saved[key] = data;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    alert(`Draft saved: ${key}`);
  } catch (error) {
    alert('Could not save this draft. Browser storage may be full or unavailable.');
  }
}

function openDraft() {
  const saved = readSavedInvoices();
  const keys = Object.keys(saved);
  if (!keys.length) {
    alert('There are no saved drafts in this browser yet.');
    return;
  }
  const choice = prompt('Enter the quotation number to open:\\n' + keys.join('\n'), keys[keys.length - 1]);
  if (choice === null) return;
  if (!saved[choice]) {
    alert('No draft found with that quotation number.');
    return;
  }
  applyData(saved[choice]);
}

function saveSettings() {
  const ids = [
    'sellerName','sellerAddress','sellerMobile','sellerEmail','bankAccountName','bankName',
    'bankAccountNumber','bankIfsc','bankBranch','sellerCity','iecNumber','sellerPan','sellerGst'
  ];
  const settings = {};
  ids.forEach((id) => { settings[id] = $(id).value; });
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (error) { /* ignore */ }
}

function loadSettings() {
  try {
    const settings = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    Object.entries(settings).forEach(([id, value]) => { if ($(id) && value !== undefined) $(id).value = value; });
  } catch (error) { console.warn('Saved settings could not be loaded.', error); }
}

function newInvoice() {
  if (!confirm('Start a new invoice? Save the current draft first if you need it later.')) return;
  const keep = [
    'sellerName','sellerAddress','sellerMobile','sellerEmail','bankAccountName','bankName',
    'bankAccountNumber','bankIfsc','bankBranch','sellerCity','iecNumber','sellerPan','sellerGst','hsn'
  ];
  inputIds.forEach((id) => { if (!keep.includes(id)) $(id).value = ''; });
  $('invoiceType').value = 'EPCG';
  $('freightAmount').value = '0';
  $('dutyRate').value = '0';
  $('dutyOverride').value = '';
  $('clearingAmount').value = '0';
  $('cgstRate').value = '9';
  $('sgstRate').value = '9';
  $('roundOff').value = '0';
  $('quoteDate').value = new Date().toISOString().slice(0, 10);
  machines = [];
  terms = [];
  renderMachineEditor();
  renderTermsEditor();
  addMachine();
  updatePreview();
}

function bindEvents() {
  inputIds.forEach((id) => {
    $(id).addEventListener('input', () => {
      updatePreview();
      if (['sellerName','sellerAddress','sellerMobile','sellerEmail','bankAccountName','bankName','bankAccountNumber','bankIfsc','bankBranch','sellerCity','iecNumber','sellerPan','sellerGst'].includes(id)) saveSettings();
    });
    $(id).addEventListener('change', updatePreview);
  });

  $('addMachineBtn').addEventListener('click', () => addMachine());
  $('machineEditor').addEventListener('input', (event) => {
    const field = event.target.dataset.machineField;
    const id = event.target.dataset.id;
    if (!field || !id) return;
    const machine = machines.find((item) => item.id === id);
    if (!machine) return;
    machine[field] = ['quantity','fobUsd','exchangeRate'].includes(field)
      ? (Number(event.target.value) || 0) : event.target.value;
    updatePreview();
  });
  $('machineEditor').addEventListener('click', (event) => {
    const button = event.target.closest('[data-action="remove-machine"]');
    if (!button) return;
    machines = machines.filter((item) => item.id !== button.dataset.id);
    renderMachineEditor();
    updatePreview();
  });

  $('addTermBtn').addEventListener('click', () => addTerm());
  $('termsEditor').addEventListener('input', (event) => {
    const field = event.target.dataset.termField;
    const term = terms.find((item) => item.id === event.target.dataset.id);
    if (!field || !term) return;
    term[field] = event.target.value;
    updatePreview();
  });
  $('termsEditor').addEventListener('click', (event) => {
    const button = event.target.closest('[data-action="remove-term"]');
    if (!button) return;
    terms = terms.filter((item) => item.id !== button.dataset.id);
    renderTermsEditor();
    updatePreview();
  });

  $('saveInvoiceBtn').addEventListener('click', saveDraft);
  $('openInvoiceBtn').addEventListener('click', openDraft);
  $('newInvoiceBtn').addEventListener('click', newInvoice);
  $('printInvoiceBtn').addEventListener('click', () => window.print());
}

function initialise() {
  loadSettings();
  $('quoteDate').value = new Date().toISOString().slice(0, 10);
  terms = [
    { id: makeId(), label: 'Port of Landing', value: 'Any port in India' },
    { id: makeId(), label: 'Payment Terms', value: '25% Advance and Balance 75% at the time of shipment' },
    { id: makeId(), label: 'Delivery Period', value: '90 to 120 days from the date of booking' },
    { id: makeId(), label: 'Warranty', value: '1 year warranty from date of installation' },
    { id: makeId(), label: 'Sale Condition', value: '' }
  ];
  bindEvents();
  renderTermsEditor();
  addMachine();
  updatePreview();
}

document.addEventListener('DOMContentLoaded', initialise);
