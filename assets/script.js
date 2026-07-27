'use strict';

/* Directory of tech companies in Ireland.
   Fetches the CSV, parses it with a minimal RFC-4180 parser, renders the list,
   and filters live by company name and address. No dependencies. */

const CSV_URL = 'irelandtechcompanies.csv';

const els = {
  search: document.getElementById('search'),
  count: document.getElementById('count'),
  results: document.getElementById('results'),
  empty: document.getElementById('empty'),
};

let companies = [];

/* Minimal RFC-4180 CSV parser.
   Handles quoted fields, escaped "" quotes, and commas/newlines inside quotes.
   Leading lines beginning with "#" (attribution comments) are skipped first. */
function parseCSV(text) {
  // Strip a UTF-8 BOM if present.
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);

  // Drop leading full-line "#" comments (safe: comments contain no quotes/newlines).
  while (text.startsWith('#')) {
    const nl = text.indexOf('\n');
    if (nl === -1) { text = ''; break; }
    text = text.slice(nl + 1);
  }

  const rows = [];
  let field = '';
  let record = [];
  let inQuotes = false;
  let i = 0;
  const n = text.length;

  const endField = () => { record.push(field); field = ''; };
  const endRecord = () => {
    endField();
    // Ignore blank trailing lines.
    if (record.length > 1 || record[0] !== '') rows.push(record);
    record = [];
  };

  while (i < n) {
    const c = text[i];

    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 2; continue; } // escaped quote
        inQuotes = false; i++; continue;
      }
      field += c; i++; continue;
    }

    if (c === '"') { inQuotes = true; i++; continue; }
    if (c === ',') { endField(); i++; continue; }
    if (c === '\r') { i++; continue; }
    if (c === '\n') { endRecord(); i++; continue; }
    field += c; i++;
  }
  // Flush the final field/record if the file doesn't end with a newline.
  if (field !== '' || record.length > 0) endRecord();

  if (rows.length === 0) return [];

  const header = rows[0].map((h) => h.trim().toLowerCase());
  return rows.slice(1).map((r) => {
    const obj = {};
    header.forEach((key, idx) => { obj[key] = (r[idx] || '').trim(); });
    return obj;
  });
}

function render(list) {
  els.results.innerHTML = '';

  if (list.length === 0) {
    els.empty.hidden = false;
    return;
  }
  els.empty.hidden = true;

  const frag = document.createDocumentFragment();
  for (const c of list) {
    const li = document.createElement('li');
    li.className = 'company';

    const name = document.createElement('div');
    name.className = 'company-name';
    if (c.website) {
      const a = document.createElement('a');
      a.href = c.website;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = c.name;
      name.appendChild(a);
    } else {
      name.textContent = c.name;
    }
    li.appendChild(name);

    const meta = document.createElement('div');
    meta.className = 'company-meta';
    const bits = [];
    if (c.size) bits.push(c.size);
    if (c.address) bits.push(c.address);
    meta.textContent = bits.join(' · ');
    li.appendChild(meta);

    frag.appendChild(li);
  }
  els.results.appendChild(frag);
}

function updateCount(shown) {
  const total = companies.length;
  if (shown === total) {
    els.count.textContent = `${total} ${total === 1 ? 'company' : 'companies'}`;
  } else {
    els.count.textContent = `${shown} of ${total} companies`;
  }
}

function applyFilter() {
  const q = els.search.value.trim().toLowerCase();
  const list = q
    ? companies.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.address.toLowerCase().includes(q)
      )
    : companies;
  render(list);
  updateCount(list.length);
}

async function init() {
  try {
    const res = await fetch(CSV_URL, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    companies = parseCSV(text).filter((c) => c.name);

    render(companies);
    updateCount(companies.length);
    els.search.addEventListener('input', applyFilter);
  } catch (err) {
    els.count.textContent = 'Could not load the company directory. Please try again later.';
    els.count.classList.add('error');
    els.search.disabled = true;
    // eslint-disable-next-line no-console
    console.error('Failed to load', CSV_URL, err);
  }
}

init();
