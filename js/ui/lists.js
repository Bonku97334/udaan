/**
 * Udaan — All 8 Category List Screens with Edit, Delete, Reorder & Past-Date Lock
 * Rules (Section 8):
 *  - Rule 1: Every entry in every category can be edited and deleted from its list.
 *  - Rule 2: My Note Book entries can be edited and deleted on any date.
 *  - Rule 3: Past dates (< today) are locked for all other dated categories (lock icon shown; edit/delete/tick blocked).
 */

import { Api } from '../api.js';
import { formatTime12h, formatDateDisplay, getTodayKolkata } from './dashboard.js';
import { openAddForm } from './forms.js';

const HEALTH_TYPES = ['MEDICINE', 'BP', 'SUGAR', 'DOCTOR VISIT', 'OTHERS'];

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatINR(num) {
  const n = Number(num || 0);
  return '₹' + n.toLocaleString('en-IN');
}

function lockIconSvg() {
  return `
    <span class="lock-badge" title="Past-dated entry is locked" aria-label="Locked past entry">
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2">
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </svg>
    </span>
  `;
}

function actionButtonsHtml(id, isLocked) {
  if (isLocked) {
    return `<div class="row-actions">${lockIconSvg()}</div>`;
  }
  return `
    <div class="row-actions">
      <button type="button" class="mini-btn edit-row-btn" data-id="${escapeHtml(id)}" aria-label="Edit">Edit</button>
      <button type="button" class="mini-btn danger del-row-btn" data-id="${escapeHtml(id)}" aria-label="Delete">Del</button>
    </div>
  `;
}

export async function renderCategoryScreen(container, category, ctx) {
  container.innerHTML = `
    <div class="card">
      <div class="section-header">
        <h2 class="section-title">${escapeHtml(category)}</h2>
        <button type="button" class="view-all-btn" id="listBackBtn">Back</button>
      </div>
      <div class="skeleton-line" style="height:36px;"></div>
      <div class="skeleton-line" style="height:140px;"></div>
    </div>
  `;

  document.getElementById('listBackBtn').addEventListener('click', () => ctx.navigate('home'));

  const res = await Api.listRecords(category);
  if (!res.ok) {
    container.innerHTML = `
      <div class="card">
        <div class="section-header">
          <h2 class="section-title">${escapeHtml(category)}</h2>
          <button type="button" class="view-all-btn" id="listBackBtn2">Back</button>
        </div>
        <div class="empty-state">${escapeHtml(res.error || 'Could not load records.')}</div>
      </div>
    `;
    document.getElementById('listBackBtn2').addEventListener('click', () => ctx.navigate('home'));
    return;
  }

  const rows = Array.isArray(res.data) ? res.data : [];
  const today = getTodayKolkata();

  renderScreenBody(container, category, rows, today, ctx);
}

function renderScreenBody(container, category, rows, today, ctx) {
  let bodyHtml = '';

  if (rows.length === 0) {
    bodyHtml = `<div class="empty-state">No entries in ${escapeHtml(category)} yet. Tap "+ Add" to create one.</div>`;
  } else if (category === 'Task') {
    bodyHtml = renderTaskTable(rows, today);
  } else if (category === 'Fitness') {
    bodyHtml = renderFitnessTable(rows);
  } else if (category === 'Daily Routine') {
    bodyHtml = renderRoutineTable(rows);
  } else if (category === 'Health Record') {
    bodyHtml = renderHealthTable(rows, today);
  } else if (category === 'Finance Planning' || category === 'Dreams') {
    bodyHtml = renderGroupedBudgetTables(rows, today);
  } else if (category === 'Habits') {
    bodyHtml = renderHabitsTable(rows, today);
  } else if (category === 'My Note Book') {
    bodyHtml = renderNotebookCards(rows);
  }

  container.innerHTML = `
    <div class="card">
      <div class="section-header">
        <h2 class="section-title">${escapeHtml(category)}</h2>
        <div style="display:flex;gap:8px;align-items:center;">
          <button type="button" id="screenAddBtn" class="btn btn-primary" style="min-height:40px;padding:6px 12px;font-size:13px;">+ Add</button>
          <button type="button" id="screenBackBtn" class="btn btn-secondary" style="min-height:40px;padding:6px 12px;font-size:13px;">Home</button>
        </div>
      </div>
      ${bodyHtml}
    </div>
  `;

  document.getElementById('screenBackBtn').addEventListener('click', () => ctx.navigate('home'));
  document.getElementById('screenAddBtn').addEventListener('click', () => {
    openAddForm(category, ctx.getLists(), {
      openModal: ctx.openModal,
      closeModal: ctx.closeModal,
      showToast: ctx.showToast,
      onSaved: () => {
        ctx.refreshDashboardCache();
        renderCategoryScreen(container, category, ctx);
      }
    });
  });

  bindRowEvents(container, category, rows, today, ctx);
}

/* ============================================================================
   TABLE / CARD RENDERERS PER CATEGORY
   ========================================================================== */

function renderTaskTable(rows, today) {
  return `
    <div class="table-scroll" style="max-height:65vh;">
      <table class="udaan-table">
        <thead>
          <tr>
            <th>SL</th>
            <th>TASK</th>
            <th>DATE &amp; TIME</th>
            <th>TYPE</th>
            <th>DONE</th>
            <th>ACTIONS</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((r, i) => {
            const locked = Boolean(r.Date && r.Date < today);
            return `
              <tr class="${r.Done ? 'row-done' : ''}">
                <td>${i + 1}</td>
                <td>
                  <strong>${escapeHtml(r.Title)}</strong>
                  ${r.Note ? `<div class="sub-note">${escapeHtml(r.Note)}</div>` : ''}
                </td>
                <td>${escapeHtml(formatDateDisplay(r.Date))}<br><span class="sub-note">${escapeHtml(formatTime12h(r.Time))}</span></td>
                <td class="no-strike"><span class="type-pill">${escapeHtml(r.TaskType)}</span></td>
                <td class="no-strike" style="padding:0;">
                  <label class="tick-wrap">
                    <input type="checkbox" class="tick-box list-tick" data-id="${escapeHtml(r.ID)}" ${r.Done ? 'checked' : ''} ${locked ? 'disabled' : ''} />
                  </label>
                </td>
                <td class="no-strike">${actionButtonsHtml(r.ID, locked)}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderFitnessTable(rows) {
  return `
    <div class="table-scroll" style="max-height:65vh;">
      <table class="udaan-table">
        <thead>
          <tr>
            <th>ORDER</th>
            <th>EXERCISE</th>
            <th>ROUNDS</th>
            <th>ACTIONS</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((r, i) => `
            <tr>
              <td>
                <div class="order-controls">
                  <button type="button" class="mini-btn move-up-btn" data-id="${escapeHtml(r.ID)}" ${i === 0 ? 'disabled' : ''} aria-label="Move up">↑</button>
                  <button type="button" class="mini-btn move-down-btn" data-id="${escapeHtml(r.ID)}" ${i === rows.length - 1 ? 'disabled' : ''} aria-label="Move down">↓</button>
                </div>
              </td>
              <td><strong>${escapeHtml(r.Exercise)}</strong></td>
              <td>${escapeHtml(r.Rounds)}</td>
              <td>${actionButtonsHtml(r.ID, false)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderRoutineTable(rows) {
  return `
    <div class="table-scroll" style="max-height:65vh;">
      <table class="udaan-table">
        <thead>
          <tr>
            <th>ORDER</th>
            <th>ROUTINE</th>
            <th>START</th>
            <th>END</th>
            <th>ACTIONS</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((r, i) => {
            const nextDay = r.StartTime && r.EndTime && r.EndTime < r.StartTime;
            return `
              <tr>
                <td>
                  <div class="order-controls">
                    <button type="button" class="mini-btn move-up-btn" data-id="${escapeHtml(r.ID)}" ${i === 0 ? 'disabled' : ''} aria-label="Move up">↑</button>
                    <button type="button" class="mini-btn move-down-btn" data-id="${escapeHtml(r.ID)}" ${i === rows.length - 1 ? 'disabled' : ''} aria-label="Move down">↓</button>
                  </div>
                </td>
                <td><strong>${escapeHtml(r.Routine)}</strong></td>
                <td>${escapeHtml(formatTime12h(r.StartTime))}</td>
                <td>${r.EndTime ? escapeHtml(formatTime12h(r.EndTime)) + (nextDay ? ' (+1d)' : '') : '—'}</td>
                <td>${actionButtonsHtml(r.ID, false)}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderHealthTable(rows, today) {
  return `
    <div class="table-scroll" style="max-height:65vh;">
      <table class="udaan-table">
        <thead>
          <tr>
            <th>SL NO</th>
            <th>PERSON</th>
            <th>TYPE</th>
            <th>DATE &amp; TIME</th>
            <th>VALUE / NOTE</th>
            <th>ACTIONS</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((r, i) => {
            const locked = Boolean(r.Date && r.Date < today);
            return `
              <tr>
                <td>${r.SL || i + 1}</td>
                <td><strong>${escapeHtml(r.Person)}</strong></td>
                <td><span class="type-pill">${escapeHtml(r.Type)}</span></td>
                <td>${escapeHtml(formatDateDisplay(r.Date))}<br><span class="sub-note">${escapeHtml(formatTime12h(r.Time))}</span></td>
                <td>${escapeHtml(r.ValueNote)}</td>
                <td>${actionButtonsHtml(r.ID, locked)}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderGroupedBudgetTables(rows, today) {
  const groups = {};
  rows.forEach((r) => {
    const cat = r.Category || 'GENERAL';
    if (!groups[cat]) groups[cat] = [];
    groups[cat].push(r);
  });

  const grandTotal = rows.reduce((sum, r) => sum + Number(r.Budget || 0), 0);

  return `
    <div class="grand-total-bar">
      <span>Total Across All Categories</span>
      <strong>${formatINR(grandTotal)}</strong>
    </div>
    ${Object.keys(groups).map((cat) => {
      const items = groups[cat];
      const catTotal = items.reduce((sum, r) => sum + Number(r.Budget || 0), 0);
      return `
        <div class="group-block">
          <div class="group-header">
            <span class="group-title">${escapeHtml(cat)}</span>
            <span class="group-subtotal">Subtotal: ${formatINR(catTotal)}</span>
          </div>
          <div class="table-scroll">
            <table class="udaan-table">
              <thead>
                <tr>
                  <th>SL</th>
                  <th>ITEM</th>
                  <th>BUDGET</th>
                  <th>TARGET DATE</th>
                  <th>STATUS</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                ${items.map((r, i) => {
                  const locked = Boolean(r.TargetDate && r.TargetDate < today);
                  return `
                    <tr class="${r.Done ? 'row-done' : ''}">
                      <td>${r.SL || i + 1}</td>
                      <td><strong>${escapeHtml(r.Item)}</strong></td>
                      <td>${formatINR(r.Budget)}</td>
                      <td>${escapeHtml(formatDateDisplay(r.TargetDate))}</td>
                      <td class="no-strike" style="padding:0;">
                        <label class="tick-wrap">
                          <input type="checkbox" class="tick-box list-tick" data-id="${escapeHtml(r.ID)}" ${r.Done ? 'checked' : ''} ${locked ? 'disabled' : ''} />
                        </label>
                      </td>
                      <td class="no-strike">${actionButtonsHtml(r.ID, locked)}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }).join('')}
  `;
}

function renderHabitsTable(rows, today) {
  return `
    <div class="table-scroll" style="max-height:65vh;">
      <table class="udaan-table">
        <thead>
          <tr>
            <th>CATEGORY</th>
            <th>HABIT</th>
            <th>DATE</th>
            <th>STATUS</th>
            <th>ACTIONS</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((r) => {
            const locked = Boolean(r.Date && r.Date < today);
            const hint = r.Category === 'DISTRACTION' ? 'I avoided it' : 'I did it';
            return `
              <tr class="${r.Done ? 'row-done' : ''}">
                <td class="no-strike"><span class="type-pill">${escapeHtml(r.Category)}</span></td>
                <td><strong>${escapeHtml(r.Habit)}</strong></td>
                <td>${escapeHtml(formatDateDisplay(r.Date))}</td>
                <td class="no-strike">
                  <div style="display:flex;flex-direction:column;align-items:center;">
                    <label class="tick-wrap" style="min-height:36px;">
                      <input type="checkbox" class="tick-box list-tick" data-id="${escapeHtml(r.ID)}" ${r.Done ? 'checked' : ''} ${locked ? 'disabled' : ''} />
                    </label>
                    <span class="sub-note">${hint}</span>
                  </div>
                </td>
                <td class="no-strike">${actionButtonsHtml(r.ID, locked)}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderNotebookCards(rows) {
  return `
    <div class="note-cards-list">
      ${rows.map((r) => `
        <article class="note-card">
          <div class="note-card-top">
            <span class="note-date">${escapeHtml(formatDateDisplay(r.Date))}</span>
            ${actionButtonsHtml(r.ID, false)}
          </div>
          <p class="note-content">${escapeHtml(r.Note).replace(/\n/g, '<br>')}</p>
        </article>
      `).join('')}
    </div>
  `;
}

/* ============================================================================
   EVENT BINDINGS: TICK, DELETE, REORDER, AND EDIT MODALS
   ========================================================================== */

function bindRowEvents(container, category, rows, today, ctx) {
  // Tick checkboxes (Task, Finance Planning, Dreams, Habits)
  container.querySelectorAll('.list-tick').forEach((cb) => {
    cb.addEventListener('change', async () => {
      const id = cb.getAttribute('data-id');
      const done = cb.checked;
      const tr = cb.closest('tr');
      if (tr) tr.classList.toggle('row-done', done);

      const res = await Api.updateRecord(category, id, { Done: done });
      if (!res.ok) {
        cb.checked = !done;
        if (tr) tr.classList.toggle('row-done', !done);
        ctx.showToast(res.error || 'Could not update status.', true);
      } else {
        ctx.refreshDashboardCache();
      }
    });
  });

  // Delete buttons
  container.querySelectorAll('.del-row-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      ctx.openModal(
        'Confirm Delete',
        `
          <p style="margin:0 0 14px;">Are you sure you want to delete this entry? This cannot be undone.</p>
          <div class="form-actions">
            <button type="button" id="cancelDelBtn" class="btn btn-secondary">Cancel</button>
            <button type="button" id="confirmDelBtn" class="btn btn-danger">Delete</button>
          </div>
        `
      );
      document.getElementById('cancelDelBtn').addEventListener('click', ctx.closeModal);
      document.getElementById('confirmDelBtn').addEventListener('click', async () => {
        ctx.closeModal();
        const res = await Api.deleteRecord(category, id);
        if (res.ok) {
          ctx.showToast('Entry deleted.');
          ctx.refreshDashboardCache();
          renderCategoryScreen(container, category, ctx);
        } else {
          ctx.showToast(res.error || 'Delete blocked.', true);
        }
      });
    });
  });

  // Reorder Up / Down (Fitness & Daily Routine)
  const handleMove = async (id, direction) => {
    const idx = rows.findIndex((r) => r.ID === id);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= rows.length) return;
    const copy = [...rows];
    const temp = copy[idx];
    copy[idx] = copy[swapIdx];
    copy[swapIdx] = temp;
    const orderedIds = copy.map((r) => r.ID);

    renderScreenBody(container, category, copy, today, ctx);
    const res = await Api.reorderRecords(category, orderedIds);
    if (res.ok) {
      ctx.showToast('Order updated.');
      ctx.refreshDashboardCache();
    } else {
      ctx.showToast(res.error || 'Could not save order.', true);
      renderCategoryScreen(container, category, ctx);
    }
  };

  container.querySelectorAll('.move-up-btn').forEach((btn) => {
    btn.addEventListener('click', () => handleMove(btn.getAttribute('data-id'), -1));
  });
  container.querySelectorAll('.move-down-btn').forEach((btn) => {
    btn.addEventListener('click', () => handleMove(btn.getAttribute('data-id'), 1));
  });

  // Edit buttons
  container.querySelectorAll('.edit-row-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      const record = rows.find((r) => r.ID === id);
      if (record) {
        openEditModal(category, record, today, () => {
          ctx.refreshDashboardCache();
          renderCategoryScreen(container, category, ctx);
        }, ctx);
      }
    });
  });
}

function openEditModal(category, rec, today, onUpdated, ctx) {
  const lists = ctx.getLists();

  if (category === 'Task') {
    const taskTypes = lists.TaskTypes || ['Professional', 'Personal', 'Social', 'Ad-hoc', 'Home work', 'Long goal', 'Unplanned'];
    ctx.openModal(
      'Edit Task',
      `
        <form id="editRecordForm" class="udaan-form">
          <div class="form-group">
            <label class="field-label">Task Title *</label>
            <input id="edTitle" type="text" class="text-input" value="${escapeHtml(rec.Title)}" required />
          </div>
          <div class="form-row-2">
            <div class="form-group">
              <label class="field-label">Assigned Date *</label>
              <input id="edDate" type="date" class="text-input" value="${escapeHtml(rec.Date)}" min="${today}" required />
            </div>
            <div class="form-group">
              <label class="field-label">Assigned Time *</label>
              <input id="edTime" type="time" class="text-input" value="${escapeHtml(rec.Time)}" required />
            </div>
          </div>
          <div class="form-group">
            <label class="field-label">Task Type *</label>
            <select id="edType" class="text-input">
              ${taskTypes.map((t) => `<option value="${escapeHtml(t)}" ${t === rec.TaskType ? 'selected' : ''}>${escapeHtml(t)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="field-label">Note</label>
            <textarea id="edNote" class="text-input text-area" rows="2">${escapeHtml(rec.Note)}</textarea>
          </div>
          <div class="form-actions">
            <button type="button" id="edCancel" class="btn btn-secondary">Cancel</button>
            <button type="submit" class="btn btn-primary">Save</button>
          </div>
        </form>
      `
    );
    document.getElementById('edCancel').addEventListener('click', ctx.closeModal);
    document.getElementById('editRecordForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      await saveEdit(category, rec.ID, {
        Title: document.getElementById('edTitle').value.trim(),
        Date: document.getElementById('edDate').value,
        Time: document.getElementById('edTime').value,
        TaskType: document.getElementById('edType').value,
        Note: document.getElementById('edNote').value.trim()
      }, onUpdated, ctx);
    });
    return;
  }

  if (category === 'Fitness') {
    ctx.openModal(
      'Edit Exercise',
      `
        <form id="editRecordForm" class="udaan-form">
          <div class="form-group">
            <label class="field-label">Exercise *</label>
            <input id="edExercise" type="text" class="text-input" value="${escapeHtml(rec.Exercise)}" required />
          </div>
          <div class="form-group">
            <label class="field-label">Rounds *</label>
            <input id="edRounds" type="text" class="text-input" value="${escapeHtml(rec.Rounds)}" required />
          </div>
          <div class="form-actions">
            <button type="button" id="edCancel" class="btn btn-secondary">Cancel</button>
            <button type="submit" class="btn btn-primary">Save</button>
          </div>
        </form>
      `
    );
    document.getElementById('edCancel').addEventListener('click', ctx.closeModal);
    document.getElementById('editRecordForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      await saveEdit(category, rec.ID, {
        Exercise: document.getElementById('edExercise').value.trim(),
        Rounds: document.getElementById('edRounds').value.trim()
      }, onUpdated, ctx);
    });
    return;
  }

  if (category === 'Daily Routine') {
    ctx.openModal(
      'Edit Routine Item',
      `
        <form id="editRecordForm" class="udaan-form">
          <div class="form-group">
            <label class="field-label">Routine *</label>
            <input id="edRoutine" type="text" class="text-input" value="${escapeHtml(rec.Routine)}" required />
          </div>
          <div class="form-row-2">
            <div class="form-group">
              <label class="field-label">Start Time *</label>
              <input id="edStart" type="time" class="text-input" value="${escapeHtml(rec.StartTime)}" required />
            </div>
            <div class="form-group">
              <label class="field-label">End Time</label>
              <input id="edEnd" type="time" class="text-input" value="${escapeHtml(rec.EndTime)}" />
            </div>
          </div>
          <div class="form-actions">
            <button type="button" id="edCancel" class="btn btn-secondary">Cancel</button>
            <button type="submit" class="btn btn-primary">Save</button>
          </div>
        </form>
      `
    );
    document.getElementById('edCancel').addEventListener('click', ctx.closeModal);
    document.getElementById('editRecordForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      await saveEdit(category, rec.ID, {
        Routine: document.getElementById('edRoutine').value.trim(),
        StartTime: document.getElementById('edStart').value,
        EndTime: document.getElementById('edEnd').value
      }, onUpdated, ctx);
    });
    return;
  }

  if (category === 'Health Record') {
    ctx.openModal(
      'Edit Health Record',
      `
        <form id="editRecordForm" class="udaan-form">
          <div class="form-group">
            <label class="field-label">Person *</label>
            <input id="edPerson" type="text" class="text-input" value="${escapeHtml(rec.Person)}" required />
          </div>
          <div class="form-group">
            <label class="field-label">Type *</label>
            <select id="edHealthType" class="text-input">
              ${HEALTH_TYPES.map((t) => `<option value="${t}" ${t === rec.Type ? 'selected' : ''}>${t}</option>`).join('')}
            </select>
          </div>
          <div class="form-row-2">
            <div class="form-group">
              <label class="field-label">Date *</label>
              <input id="edDate" type="date" class="text-input" value="${escapeHtml(rec.Date)}" min="${today}" required />
            </div>
            <div class="form-group">
              <label class="field-label">Time *</label>
              <input id="edTime" type="time" class="text-input" value="${escapeHtml(rec.Time)}" required />
            </div>
          </div>
          <div class="form-group">
            <label class="field-label">Value / Note *</label>
            <input id="edVal" type="text" class="text-input" value="${escapeHtml(rec.ValueNote)}" required />
          </div>
          <div class="form-actions">
            <button type="button" id="edCancel" class="btn btn-secondary">Cancel</button>
            <button type="submit" class="btn btn-primary">Save</button>
          </div>
        </form>
      `
    );
    document.getElementById('edCancel').addEventListener('click', ctx.closeModal);
    document.getElementById('editRecordForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      await saveEdit(category, rec.ID, {
        Person: document.getElementById('edPerson').value.trim(),
        Type: document.getElementById('edHealthType').value,
        Date: document.getElementById('edDate').value,
        Time: document.getElementById('edTime').value,
        ValueNote: document.getElementById('edVal').value.trim()
      }, onUpdated, ctx);
    });
    return;
  }

  if (category === 'Finance Planning' || category === 'Dreams') {
    const cats = category === 'Finance Planning'
      ? (lists.FinanceCategories || ['PERSONAL', 'HOME DÉCOR', 'HOME LAND', "BINITA'S"])
      : (lists.DreamCategories || ['PERSONAL', 'FAMILY', 'SOCIAL', "BINITA'S"]);
    ctx.openModal(
      `Edit ${category}`,
      `
        <form id="editRecordForm" class="udaan-form">
          <div class="form-group">
            <label class="field-label">Category *</label>
            <select id="edCat" class="text-input">
              ${cats.map((c) => `<option value="${escapeHtml(c)}" ${c === rec.Category ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="field-label">Item *</label>
            <input id="edItem" type="text" class="text-input" value="${escapeHtml(rec.Item)}" required />
          </div>
          <div class="form-row-2">
            <div class="form-group">
              <label class="field-label">Budget (₹) *</label>
              <input id="edBudget" type="number" min="0" step="1" class="text-input" value="${Number(rec.Budget || 0)}" required />
            </div>
            <div class="form-group">
              <label class="field-label">Target Date *</label>
              <input id="edTargetDate" type="date" class="text-input" value="${escapeHtml(rec.TargetDate)}" min="${today}" required />
            </div>
          </div>
          <div class="form-actions">
            <button type="button" id="edCancel" class="btn btn-secondary">Cancel</button>
            <button type="submit" class="btn btn-primary">Save</button>
          </div>
        </form>
      `
    );
    document.getElementById('edCancel').addEventListener('click', ctx.closeModal);
    document.getElementById('editRecordForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      await saveEdit(category, rec.ID, {
        Category: document.getElementById('edCat').value,
        Item: document.getElementById('edItem').value.trim(),
        Budget: Number(document.getElementById('edBudget').value),
        TargetDate: document.getElementById('edTargetDate').value
      }, onUpdated, ctx);
    });
    return;
  }

  if (category === 'Habits') {
    ctx.openModal(
      'Edit Habit',
      `
        <form id="editRecordForm" class="udaan-form">
          <div class="form-group">
            <label class="field-label">Category *</label>
            <select id="edHabitCat" class="text-input">
              <option value="DISCIPLINE" ${rec.Category === 'DISCIPLINE' ? 'selected' : ''}>DISCIPLINE</option>
              <option value="DISTRACTION" ${rec.Category === 'DISTRACTION' ? 'selected' : ''}>DISTRACTION</option>
            </select>
          </div>
          <div class="form-group">
            <label class="field-label">Habit *</label>
            <input id="edHabit" type="text" class="text-input" value="${escapeHtml(rec.Habit)}" required />
          </div>
          <div class="form-group">
            <label class="field-label">Date *</label>
            <input id="edDate" type="date" class="text-input" value="${escapeHtml(rec.Date)}" min="${today}" required />
          </div>
          <div class="form-actions">
            <button type="button" id="edCancel" class="btn btn-secondary">Cancel</button>
            <button type="submit" class="btn btn-primary">Save</button>
          </div>
        </form>
      `
    );
    document.getElementById('edCancel').addEventListener('click', ctx.closeModal);
    document.getElementById('editRecordForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      await saveEdit(category, rec.ID, {
        Category: document.getElementById('edHabitCat').value,
        Habit: document.getElementById('edHabit').value.trim(),
        Date: document.getElementById('edDate').value
      }, onUpdated, ctx);
    });
    return;
  }

  if (category === 'My Note Book') {
    ctx.openModal(
      'Edit Note',
      `
        <form id="editRecordForm" class="udaan-form">
          <div class="form-group">
            <label class="field-label">Date *</label>
            <input id="edDate" type="date" class="text-input" value="${escapeHtml(rec.Date)}" required />
          </div>
          <div class="form-group">
            <label class="field-label">Note *</label>
            <textarea id="edNote" class="text-input text-area" rows="5" required>${escapeHtml(rec.Note)}</textarea>
          </div>
          <div class="form-actions">
            <button type="button" id="edCancel" class="btn btn-secondary">Cancel</button>
            <button type="submit" class="btn btn-primary">Save</button>
          </div>
        </form>
      `
    );
    document.getElementById('edCancel').addEventListener('click', ctx.closeModal);
    document.getElementById('editRecordForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      await saveEdit(category, rec.ID, {
        Date: document.getElementById('edDate').value,
        Note: document.getElementById('edNote').value.trim()
      }, onUpdated, ctx);
    });
  }
}

async function saveEdit(category, id, updates, onUpdated, ctx) {
  const res = await Api.updateRecord(category, id, updates);
  if (res.ok) {
    ctx.closeModal();
    ctx.showToast(res.queued ? 'Saved offline. Will sync automatically.' : 'Updated!');
    onUpdated();
  } else {
    ctx.showToast(res.error || 'Could not update entry.', true);
  }
}
