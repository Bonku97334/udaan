/**
 * Udaan — History & Reports with Excel (.xlsx) and PDF Downloads (Section 11)
 * File naming pattern: Udaan_<Category>_<from>_<to>.xlsx / .pdf
 */

import { Api } from '../api.js';
import { formatDateDisplay, formatTime12h, getTodayKolkata } from './dashboard.js';

const REPORT_CATEGORIES = [
  'Task',
  'Fitness',
  'Daily Routine',
  'Health Record',
  'Finance Planning',
  'Dreams',
  'Habits',
  'My Note Book'
];

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getDefaultFromDate(todayStr) {
  const dt = new Date(`${todayStr}T00:00:00+05:30`);
  dt.setDate(dt.getDate() - 6);
  return dt.toISOString().slice(0, 10);
}

export function renderReportsScreen(container, ctx) {
  const today = getTodayKolkata();
  const defaultFrom = getDefaultFromDate(today);

  container.innerHTML = `
    <div class="card">
      <div class="section-header">
        <h2 class="section-title">History &amp; Reports</h2>
        <button type="button" id="repBackBtn" class="view-all-btn">Home</button>
      </div>

      <form id="reportFilterForm" class="udaan-form">
        <div class="form-group">
          <label class="field-label" for="repCategory">Category</label>
          <select id="repCategory" class="text-input">
            ${REPORT_CATEGORIES.map((c) => `<option value="${c}">${c}</option>`).join('')}
          </select>
        </div>

        <div class="form-row-2">
          <div class="form-group">
            <label class="field-label" for="repFrom">From Date</label>
            <input id="repFrom" type="date" class="text-input" value="${defaultFrom}" required />
          </div>
          <div class="form-group">
            <label class="field-label" for="repTo">To Date</label>
            <input id="repTo" type="date" class="text-input" value="${today}" required />
          </div>
        </div>

        <button type="submit" id="runReportBtn" class="btn btn-primary btn-block">Generate Report</button>
      </form>

      <div id="reportOutput" style="margin-top:16px;"></div>
    </div>
  `;

  document.getElementById('repBackBtn').addEventListener('click', () => ctx.navigate('home'));

  const runReport = async () => {
    const category = document.getElementById('repCategory').value;
    const from = document.getElementById('repFrom').value;
    const to = document.getElementById('repTo').value;
    const out = document.getElementById('reportOutput');

    if (!from || !to || from > to) {
      ctx.showToast('Please select a valid From and To date range.', true);
      return;
    }

    out.innerHTML = '<div class="skeleton-line" style="height:120px;"></div>';
    const res = await Api.getReport(category, from, to);
    if (!res.ok) {
      out.innerHTML = `<div class="empty-state">${escapeHtml(res.error || 'Could not generate report.')}</div>`;
      return;
    }

    renderReportResult(out, res.data, ctx);
  };

  document.getElementById('reportFilterForm').addEventListener('submit', (e) => {
    e.preventDefault();
    runReport();
  });

  runReport();
}

function buildExportTableData(data) {
  const cat = data.category;
  const rows = Array.isArray(data.rows) ? data.rows : [];

  if (cat === 'Fitness' || cat === 'Daily Routine') {
    return {
      headers: ['Date', 'Completed', 'Total', 'Completion %'],
      body: rows.map((r) => [formatDateDisplay(r.Date), r.Completed, r.Total, r.Percentage])
    };
  }

  if (cat === 'Task') {
    return {
      headers: ['Date', 'Done', 'Pending', 'Total'],
      body: rows.map((r) => [formatDateDisplay(r.Date), r.Done, r.Pending, r.Total])
    };
  }

  if (cat === 'Finance Planning' || cat === 'Dreams') {
    return {
      headers: ['SL NO', 'Category', 'Item', 'Budget (INR)', 'Target Date', 'Status'],
      body: rows.map((r, i) => [
        r.SL || i + 1,
        r.Category,
        r.Item,
        Number(r.Budget || 0),
        formatDateDisplay(r.TargetDate),
        r.Done ? 'Completed' : 'Pending'
      ])
    };
  }

  if (cat === 'Habits') {
    return {
      headers: ['Date', 'Discipline Done', 'Distractions Avoided', 'Total Logged'],
      body: rows.map((r) => [
        formatDateDisplay(r.Date),
        r.DisciplineDone,
        r.DistractionsAvoided,
        r.TotalLogged
      ])
    };
  }

  if (cat === 'Health Record') {
    return {
      headers: ['SL NO', 'Person', 'Type', 'Date', 'Time', 'Value / Note'],
      body: rows.map((r, i) => [
        r.SL || i + 1,
        r.Person,
        r.Type,
        formatDateDisplay(r.Date),
        formatTime12h(r.Time),
        r.ValueNote
      ])
    };
  }

  // My Note Book
  return {
    headers: ['Date', 'Note'],
    body: rows.map((r) => [formatDateDisplay(r.Date), r.Note])
  };
}

function renderReportResult(container, data, ctx) {
  const cat = data.category;
  const tableData = buildExportTableData(data);
  const safeCatFile = cat.replace(/\s+/g, '_');
  const fileBase = `Udaan_${safeCatFile}_${data.from}_${data.to}`;

  let summaryCardsHtml = '';
  if (cat === 'Fitness' || cat === 'Daily Routine') {
    summaryCardsHtml = `
      <div class="grand-total-bar">
        <span>Average Completion (${data.summary.days} days)</span>
        <strong>${data.summary.totalCompleted} / ${data.summary.totalPossible} (${data.summary.averagePercentage})</strong>
      </div>
    `;
  } else if (cat === 'Finance Planning' || cat === 'Dreams') {
    const catList = Array.isArray(data.categorySummary) ? data.categorySummary : [];
    summaryCardsHtml = `
      <div class="grand-total-bar">
        <span>Total Budget: <strong>₹${Number(data.summary.totalBudget || 0).toLocaleString('en-IN')}</strong></span>
        <span>Done: ${data.summary.completed} · Pending: ${data.summary.pending}</span>
      </div>
      ${catList.length > 0 ? `
        <div class="table-scroll" style="margin-bottom:12px;">
          <table class="udaan-table">
            <thead>
              <tr><th>CATEGORY</th><th>TOTAL BUDGET</th><th>COMPLETED</th><th>PENDING</th></tr>
            </thead>
            <tbody>
              ${catList.map((c) => `
                <tr>
                  <td><strong>${escapeHtml(c.Category)}</strong></td>
                  <td>₹${Number(c.TotalBudget || 0).toLocaleString('en-IN')}</td>
                  <td>${c.Completed}</td>
                  <td>${c.Pending}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : ''}
    `;
  } else if (cat === 'Habits') {
    summaryCardsHtml = `
      <div class="grand-total-bar">
        <span>Discipline Done: <strong>${data.summary.disciplineDone}</strong></span>
        <span>Distractions Avoided: <strong>${data.summary.distractionsAvoided}</strong></span>
      </div>
    `;
  } else if (cat === 'Task') {
    summaryCardsHtml = `
      <div class="grand-total-bar">
        <span>Total Tasks: <strong>${data.summary.total}</strong></span>
        <span>Done: ${data.summary.done} · Pending: ${data.summary.pending}</span>
      </div>
    `;
  }

  container.innerHTML = `
    <div style="display:flex;gap:8px;margin-bottom:12px;">
      <button type="button" id="dlExcelBtn" class="btn btn-secondary" style="flex:1;font-size:13px;">Download Excel (.xlsx)</button>
      <button type="button" id="dlPdfBtn" class="btn btn-secondary" style="flex:1;font-size:13px;">Download PDF</button>
    </div>

    ${summaryCardsHtml}

    ${tableData.body.length === 0 ? `
      <div class="empty-state">No records found for ${escapeHtml(cat)} in this date range.</div>
    ` : `
      <div class="table-scroll" style="max-height:55vh;">
        <table class="udaan-table">
          <thead>
            <tr>${tableData.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr>
          </thead>
          <tbody>
            ${tableData.body.map((r) => `
              <tr>${r.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `}
  `;

  // Excel Download via SheetJS (cdnjs)
  document.getElementById('dlExcelBtn').addEventListener('click', () => {
    if (!window.XLSX) {
      ctx.showToast('Excel library still loading. Please try again in a second.', true);
      return;
    }
    const wsData = [tableData.headers, ...tableData.body];
    const ws = window.XLSX.utils.aoa_to_sheet(wsData);
    const wb = window.XLSX.utils.book_new();
    window.XLSX.utils.book_append_sheet(wb, ws, cat.slice(0, 30));
    window.XLSX.writeFile(wb, `${fileBase}.xlsx`);
    ctx.showToast(`Downloaded ${fileBase}.xlsx`);
  });

  // PDF Download via jsPDF + jsPDF-AutoTable (cdnjs)
  document.getElementById('dlPdfBtn').addEventListener('click', () => {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      ctx.showToast('PDF library still loading. Please try again in a second.', true);
      return;
    }
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    doc.setFontSize(15);
    doc.text(`Udaan — ${cat} Report`, 14, 16);
    doc.setFontSize(10);
    doc.text(`Range: ${formatDateDisplay(data.from)} to ${formatDateDisplay(data.to)}`, 14, 22);

    doc.autoTable({
      startY: 28,
      head: [tableData.headers],
      body: tableData.body,
      styles: { fontSize: 9 },
      headStyles: { fillColor: [22, 58, 122], textColor: [255, 255, 255] }
    });

    doc.save(`${fileBase}.pdf`);
    ctx.showToast(`Downloaded ${fileBase}.pdf`);
  });
}
