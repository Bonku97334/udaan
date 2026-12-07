/**
 * Udaan — All 8 Add Forms (Section 8)
 * Categories:
 *  A) Task
 *  B) Fitness (multi-row tag list up to 20 rows, then Save all)
 *  C) Daily Routine (multi-row tag list up to 20 rows, then Save all)
 *  D) Health Record (auto SL NO, Person memory suggestions, fixed Type dropdown)
 *  E) Finance Planning (auto SL NO, ₹ currency, Add new category)
 *  F) Dreams (auto SL NO, ₹ currency, Add new category)
 *  G) Habits (DISCIPLINE / DISTRACTION, tick hint under checkbox)
 *  H) My Note Book (Date, Note textarea)
 */

import { Api } from '../api.js';
import { getTodayKolkata } from './dashboard.js';

const HEALTH_TYPES = ['MEDICINE', 'BP', 'SUGAR', 'DOCTOR VISIT', 'OTHERS'];

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function openAddForm(category, lists, ctx) {
  const safeLists = {
    PersonNames: Array.isArray(lists?.PersonNames) ? lists.PersonNames : [],
    TaskTypes: Array.isArray(lists?.TaskTypes) && lists.TaskTypes.length
      ? lists.TaskTypes
      : ['Professional', 'Personal', 'Social', 'Ad-hoc', 'Home work', 'Long goal', 'Unplanned'],
    FinanceCategories: Array.isArray(lists?.FinanceCategories) && lists.FinanceCategories.length
      ? lists.FinanceCategories
      : ['PERSONAL', 'HOME DÉCOR', 'HOME LAND', "BINITA'S"],
    DreamCategories: Array.isArray(lists?.DreamCategories) && lists.DreamCategories.length
      ? lists.DreamCategories
      : ['PERSONAL', 'FAMILY', 'SOCIAL', "BINITA'S"],
    HabitCategories: ['DISCIPLINE', 'DISTRACTION']
  };

  const today = getTodayKolkata();

  switch (category) {
    case 'Task':
      renderTaskForm(safeLists, today, ctx);
      break;
    case 'Fitness':
      renderFitnessBatchForm(ctx);
      break;
    case 'Daily Routine':
      renderRoutineBatchForm(ctx);
      break;
    case 'Health Record':
      renderHealthForm(safeLists, today, ctx);
      break;
    case 'Finance Planning':
      renderBudgetPlanForm('Finance Planning', safeLists.FinanceCategories, today, ctx);
      break;
    case 'Dreams':
      renderBudgetPlanForm('Dreams', safeLists.DreamCategories, today, ctx);
      break;
    case 'Habits':
      renderHabitsForm(today, ctx);
      break;
    case 'My Note Book':
      renderNotebookForm(today, ctx);
      break;
    default:
      ctx.showToast(`Unknown category: ${category}`, true);
  }
}

/* ============================================================================
   A) TASK ADD FORM
   ========================================================================== */
function renderTaskForm(lists, today, ctx) {
  ctx.openModal(
    'Add Task',
    `
      <form id="udaanAddForm" class="udaan-form" novalidate>
        <div class="form-group">
          <label class="field-label" for="taskTitle">Task Title *</label>
          <input id="taskTitle" type="text" class="text-input" placeholder="e.g., Call client regarding Gajaldoba plot" required />
        </div>

        <div class="form-row-2">
          <div class="form-group">
            <label class="field-label" for="taskDate">Assigned Date *</label>
            <input id="taskDate" type="date" class="text-input" value="${today}" min="${today}" required />
          </div>
          <div class="form-group">
            <label class="field-label" for="taskTime">Assigned Time *</label>
            <input id="taskTime" type="time" class="text-input" value="10:00" required />
          </div>
        </div>

        <div class="form-group">
          <label class="field-label" for="taskTypeSelect">Task Type *</label>
          <select id="taskTypeSelect" class="text-input" required>
            ${lists.TaskTypes.map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('')}
            <option value="__NEW__">+ Add new type...</option>
          </select>
        </div>

        <div class="form-group hidden" id="newTaskTypeWrap">
          <label class="field-label" for="newTaskTypeInput">New Task Type Name *</label>
          <input id="newTaskTypeInput" type="text" class="text-input" placeholder="Enter new task type" />
        </div>

        <div class="form-group">
          <label class="field-label" for="taskNote">Note (optional)</label>
          <textarea id="taskNote" class="text-input text-area" rows="2" placeholder="Optional details..."></textarea>
        </div>

        <div class="form-actions">
          <button type="button" id="formCancelBtn" class="btn btn-secondary">Cancel</button>
          <button type="submit" id="formSaveBtn" class="btn btn-primary">Save</button>
        </div>
      </form>
    `
  );

  const typeSelect = document.getElementById('taskTypeSelect');
  const newWrap = document.getElementById('newTaskTypeWrap');
  const newInput = document.getElementById('newTaskTypeInput');

  typeSelect.addEventListener('change', () => {
    const isNew = typeSelect.value === '__NEW__';
    newWrap.classList.toggle('hidden', !isNew);
    if (isNew) newInput.focus();
  });

  document.getElementById('formCancelBtn').addEventListener('click', ctx.closeModal);

  document.getElementById('udaanAddForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const Title = document.getElementById('taskTitle').value.trim();
    const DateVal = document.getElementById('taskDate').value;
    const Time = document.getElementById('taskTime').value;
    const TaskType = typeSelect.value === '__NEW__' ? newInput.value.trim() : typeSelect.value;
    const Note = document.getElementById('taskNote').value.trim();

    if (!Title || !DateVal || !Time || !TaskType) {
      ctx.showToast('Please fill Title, Date, Time, and Task Type.', true);
      return;
    }

    await submitItems('Task', [{ Title, Date: DateVal, Time, TaskType, Note }], 'Task saved!', ctx);
  });
}

/* ============================================================================
   B) FITNESS ADD FORM (Multi-row tag list up to 20 rows, then Save all)
   ========================================================================== */
function renderFitnessBatchForm(ctx) {
  const staged = [];

  ctx.openModal(
    'Add Fitness Exercises',
    `
      <div class="udaan-form">
        <div id="fitnessTagList" class="staged-tags hidden" aria-label="Queued exercises"></div>

        <div class="form-group">
          <label class="field-label" for="fitExercise">Exercise *</label>
          <input id="fitExercise" type="text" class="text-input" placeholder="e.g., Push-ups, Squats, Plank" />
        </div>

        <div class="form-group">
          <label class="field-label" for="fitRounds">Rounds *</label>
          <input id="fitRounds" type="text" class="text-input" placeholder="e.g., 30 x 2, 60, 1 min" />
        </div>

        <button type="button" id="addFitRowBtn" class="btn btn-secondary btn-block">
          + Add to List (<span id="fitCountLabel">0</span>/20)
        </button>

        <div class="form-actions" style="margin-top:8px;">
          <button type="button" id="formCancelBtn" class="btn btn-secondary">Cancel</button>
          <button type="button" id="formSaveAllBtn" class="btn btn-primary">Save All</button>
        </div>
      </div>
    `
  );

  const exInput = document.getElementById('fitExercise');
  const roundsInput = document.getElementById('fitRounds');
  const tagBox = document.getElementById('fitnessTagList');
  const countEl = document.getElementById('fitCountLabel');

  function refreshTags() {
    countEl.textContent = String(staged.length);
    if (staged.length === 0) {
      tagBox.classList.add('hidden');
      tagBox.innerHTML = '';
      return;
    }
    tagBox.classList.remove('hidden');
    tagBox.innerHTML = staged
      .map(
        (item, i) => `
        <span class="staged-tag">
          <span>${escapeHtml(item.Exercise)} (${escapeHtml(item.Rounds)})</span>
          <button type="button" class="tag-remove-btn" data-idx="${i}" aria-label="Remove">×</button>
        </span>
      `
      )
      .join('');

    tagBox.querySelectorAll('.tag-remove-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        staged.splice(Number(btn.getAttribute('data-idx')), 1);
        refreshTags();
      });
    });
  }

  document.getElementById('addFitRowBtn').addEventListener('click', () => {
    const Exercise = exInput.value.trim();
    const Rounds = roundsInput.value.trim();
    if (!Exercise || !Rounds) {
      ctx.showToast('Enter both Exercise and Rounds first.', true);
      return;
    }
    if (staged.length >= 20) {
      ctx.showToast('Maximum 20 exercises per batch.', true);
      return;
    }
    staged.push({ Exercise, Rounds });
    exInput.value = '';
    roundsInput.value = '';
    exInput.focus();
    refreshTags();
  });

  document.getElementById('formCancelBtn').addEventListener('click', ctx.closeModal);

  document.getElementById('formSaveAllBtn').addEventListener('click', async () => {
    // Include currently typed row if non-empty
    const pendingEx = exInput.value.trim();
    const pendingRounds = roundsInput.value.trim();
    if (pendingEx || pendingRounds) {
      if (!pendingEx || !pendingRounds) {
        ctx.showToast('Complete or clear the current Exercise and Rounds fields.', true);
        return;
      }
      if (staged.length < 20) {
        staged.push({ Exercise: pendingEx, Rounds: pendingRounds });
      }
    }

    if (staged.length === 0) {
      ctx.showToast('Add at least one exercise before saving.', true);
      return;
    }

    await submitItems(
      'Fitness',
      staged,
      `${staged.length} exercise(s) saved!`,
      ctx
    );
  });
}

/* ============================================================================
   C) DAILY ROUTINE ADD FORM (Multi-row tag list up to 20 rows, then Save all)
   ========================================================================== */
function renderRoutineBatchForm(ctx) {
  const staged = [];

  ctx.openModal(
    'Add Daily Routine Items',
    `
      <div class="udaan-form">
        <div id="routineTagList" class="staged-tags hidden" aria-label="Queued routines"></div>

        <div class="form-group">
          <label class="field-label" for="rtnTitle">Routine Title *</label>
          <input id="rtnTitle" type="text" class="text-input" placeholder="e.g., Wake up, Meditation, Sleeping" />
        </div>

        <div class="form-row-2">
          <div class="form-group">
            <label class="field-label" for="rtnStart">Start Time *</label>
            <input id="rtnStart" type="time" class="text-input" value="06:00" />
          </div>
          <div class="form-group">
            <label class="field-label" for="rtnEnd">End Time (optional)</label>
            <input id="rtnEnd" type="time" class="text-input" />
          </div>
        </div>
        <p class="field-hint" style="margin-top:-6px;">End time is optional and may fall on the next day (e.g. 11:00 PM to 06:00 AM).</p>

        <button type="button" id="addRtnRowBtn" class="btn btn-secondary btn-block">
          + Add to List (<span id="rtnCountLabel">0</span>/20)
        </button>

        <div class="form-actions" style="margin-top:8px;">
          <button type="button" id="formCancelBtn" class="btn btn-secondary">Cancel</button>
          <button type="button" id="formSaveAllBtn" class="btn btn-primary">Save All</button>
        </div>
      </div>
    `
  );

  const titleInput = document.getElementById('rtnTitle');
  const startInput = document.getElementById('rtnStart');
  const endInput = document.getElementById('rtnEnd');
  const tagBox = document.getElementById('routineTagList');
  const countEl = document.getElementById('rtnCountLabel');

  function refreshTags() {
    countEl.textContent = String(staged.length);
    if (staged.length === 0) {
      tagBox.classList.add('hidden');
      tagBox.innerHTML = '';
      return;
    }
    tagBox.classList.remove('hidden');
    tagBox.innerHTML = staged
      .map(
        (item, i) => `
        <span class="staged-tag">
          <span>${escapeHtml(item.Routine)} (${escapeHtml(item.StartTime)}${item.EndTime ? ' - ' + escapeHtml(item.EndTime) : ''})</span>
          <button type="button" class="tag-remove-btn" data-idx="${i}" aria-label="Remove">×</button>
        </span>
      `
      )
      .join('');

    tagBox.querySelectorAll('.tag-remove-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        staged.splice(Number(btn.getAttribute('data-idx')), 1);
        refreshTags();
      });
    });
  }

  document.getElementById('addRtnRowBtn').addEventListener('click', () => {
    const Routine = titleInput.value.trim();
    const StartTime = startInput.value;
    const EndTime = endInput.value || '';
    if (!Routine || !StartTime) {
      ctx.showToast('Enter Routine title and Start Time.', true);
      return;
    }
    if (staged.length >= 20) {
      ctx.showToast('Maximum 20 routine items per batch.', true);
      return;
    }
    staged.push({ Routine, StartTime, EndTime });
    titleInput.value = '';
    endInput.value = '';
    titleInput.focus();
    refreshTags();
  });

  document.getElementById('formCancelBtn').addEventListener('click', ctx.closeModal);

  document.getElementById('formSaveAllBtn').addEventListener('click', async () => {
    const pendingTitle = titleInput.value.trim();
    if (pendingTitle) {
      if (!startInput.value) {
        ctx.showToast('Enter Start Time for the current routine item.', true);
        return;
      }
      if (staged.length < 20) {
        staged.push({
          Routine: pendingTitle,
          StartTime: startInput.value,
          EndTime: endInput.value || ''
        });
      }
    }

    if (staged.length === 0) {
      ctx.showToast('Add at least one routine item before saving.', true);
      return;
    }

    await submitItems(
      'Daily Routine',
      staged,
      `${staged.length} routine item(s) saved!`,
      ctx
    );
  });
}

/* ============================================================================
   D) HEALTH RECORD ADD FORM
   ========================================================================== */
function renderHealthForm(lists, today, ctx) {
  ctx.openModal(
    'Add Health Record',
    `
      <form id="udaanAddForm" class="udaan-form" novalidate>
        <div class="form-group">
          <label class="field-label" for="healthPerson">Person * <span class="badge-auto">SL NO: Auto</span></label>
          <input id="healthPerson" type="text" list="personSuggestions" class="text-input" placeholder="Type or pick person name" required autocomplete="off" />
          <datalist id="personSuggestions">
            ${lists.PersonNames.map((p) => `<option value="${escapeHtml(p)}"></option>`).join('')}
          </datalist>
        </div>

        <div class="form-group">
          <label class="field-label" for="healthType">Type *</label>
          <select id="healthType" class="text-input" required>
            ${HEALTH_TYPES.map((t) => `<option value="${t}">${t}</option>`).join('')}
          </select>
        </div>

        <div class="form-row-2">
          <div class="form-group">
            <label class="field-label" for="healthDate">Date *</label>
            <input id="healthDate" type="date" class="text-input" value="${today}" min="${today}" required />
          </div>
          <div class="form-group">
            <label class="field-label" for="healthTime">Time *</label>
            <input id="healthTime" type="time" class="text-input" value="09:00" required />
          </div>
        </div>

        <div class="form-group">
          <label class="field-label" for="healthValue">Value / Note *</label>
          <input id="healthValue" type="text" class="text-input" placeholder="e.g., BP 120/80, Fasting Sugar 98, Metformin 500mg" required />
        </div>

        <div class="form-actions">
          <button type="button" id="formCancelBtn" class="btn btn-secondary">Cancel</button>
          <button type="submit" id="formSaveBtn" class="btn btn-primary">Save</button>
        </div>
      </form>
    `
  );

  document.getElementById('formCancelBtn').addEventListener('click', ctx.closeModal);

  document.getElementById('udaanAddForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const Person = document.getElementById('healthPerson').value.trim();
    const Type = document.getElementById('healthType').value;
    const DateVal = document.getElementById('healthDate').value;
    const Time = document.getElementById('healthTime').value;
    const ValueNote = document.getElementById('healthValue').value.trim();

    if (!Person || !Type || !DateVal || !Time || !ValueNote) {
      ctx.showToast('All Health Record fields are required.', true);
      return;
    }

    await submitItems(
      'Health Record',
      [{ Person, Type, Date: DateVal, Time, ValueNote }],
      'Health Record saved!',
      ctx
    );
  });
}

/* ============================================================================
   E) FINANCE PLANNING & F) DREAMS ADD FORM
   ========================================================================== */
function renderBudgetPlanForm(categoryLabel, categoryOptions, today, ctx) {
  const isFinance = categoryLabel === 'Finance Planning';
  ctx.openModal(
    `Add ${categoryLabel}`,
    `
      <form id="udaanAddForm" class="udaan-form" novalidate>
        <div class="form-group">
          <label class="field-label" for="planCatSelect">Category * <span class="badge-auto">SL NO: Auto</span></label>
          <select id="planCatSelect" class="text-input" required>
            ${categoryOptions.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('')}
            <option value="__NEW__">+ Add new category...</option>
          </select>
        </div>

        <div class="form-group hidden" id="newPlanCatWrap">
          <label class="field-label" for="newPlanCatInput">New Category Name *</label>
          <input id="newPlanCatInput" type="text" class="text-input" placeholder="e.g., EMERGENCY FUND" />
        </div>

        <div class="form-group">
          <label class="field-label" for="planItem">Item *</label>
          <input id="planItem" type="text" class="text-input" placeholder="${isFinance ? 'e.g., Living Room Renovation' : 'e.g., Black Bolero / Family Home'}" required />
        </div>

        <div class="form-row-2">
          <div class="form-group">
            <label class="field-label" for="planBudget">Budget (₹) *</label>
            <div class="currency-wrap">
              <span class="currency-prefix">₹</span>
              <input id="planBudget" type="number" inputmode="decimal" min="0" step="1" class="text-input currency-input" placeholder="50000" required />
            </div>
          </div>
          <div class="form-group">
            <label class="field-label" for="planDate">Target Date *</label>
            <input id="planDate" type="date" class="text-input" value="${today}" min="${today}" required />
          </div>
        </div>

        <label class="checkbox-card">
          <input id="planDone" type="checkbox" class="tick-box" />
          <span>Mark plan as complete</span>
        </label>

        <div class="form-actions">
          <button type="button" id="formCancelBtn" class="btn btn-secondary">Cancel</button>
          <button type="submit" id="formSaveBtn" class="btn btn-primary">Save</button>
        </div>
      </form>
    `
  );

  const catSelect = document.getElementById('planCatSelect');
  const newWrap = document.getElementById('newPlanCatWrap');
  const newInput = document.getElementById('newPlanCatInput');

  catSelect.addEventListener('change', () => {
    const isNew = catSelect.value === '__NEW__';
    newWrap.classList.toggle('hidden', !isNew);
    if (isNew) newInput.focus();
  });

  document.getElementById('formCancelBtn').addEventListener('click', ctx.closeModal);

  document.getElementById('udaanAddForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const Category = catSelect.value === '__NEW__' ? newInput.value.trim().toUpperCase() : catSelect.value;
    const Item = document.getElementById('planItem').value.trim();
    const BudgetRaw = document.getElementById('planBudget').value;
    const TargetDate = document.getElementById('planDate').value;
    const Done = document.getElementById('planDone').checked;

    if (!Category || !Item || BudgetRaw === '' || !TargetDate) {
      ctx.showToast('Please fill Category, Item, Budget (₹), and Target Date.', true);
      return;
    }

    await submitItems(
      categoryLabel,
      [{ Category, Item, Budget: Number(BudgetRaw), TargetDate, Done }],
      `${categoryLabel} item saved!`,
      ctx
    );
  });
}

/* ============================================================================
   G) HABITS ADD FORM
   ========================================================================== */
function renderHabitsForm(today, ctx) {
  ctx.openModal(
    'Add Habit',
    `
      <form id="udaanAddForm" class="udaan-form" novalidate>
        <div class="form-group">
          <label class="field-label" for="habitCat">Category *</label>
          <select id="habitCat" class="text-input" required>
            <option value="DISCIPLINE">DISCIPLINE</option>
            <option value="DISTRACTION">DISTRACTION</option>
          </select>
        </div>

        <div class="form-group">
          <label class="field-label" for="habitName">Habit *</label>
          <input id="habitName" type="text" class="text-input" placeholder="e.g., Morning Gratitude / No Late-Night Scrolling" required />
        </div>

        <div class="form-group">
          <label class="field-label" for="habitDate">Date *</label>
          <input id="habitDate" type="date" class="text-input" value="${today}" min="${today}" required />
        </div>

        <label class="checkbox-card" style="flex-direction:column;align-items:flex-start;gap:4px;">
          <div style="display:flex;align-items:center;gap:10px;">
            <input id="habitDone" type="checkbox" class="tick-box" />
            <strong id="habitTickLabel">Completed</strong>
          </div>
          <span id="habitTickHint" class="field-hint" style="margin:0 0 0 32px;">I did it</span>
        </label>

        <div class="form-actions">
          <button type="button" id="formCancelBtn" class="btn btn-secondary">Cancel</button>
          <button type="submit" id="formSaveBtn" class="btn btn-primary">Save</button>
        </div>
      </form>
    `
  );

  const catEl = document.getElementById('habitCat');
  const hintEl = document.getElementById('habitTickHint');
  catEl.addEventListener('change', () => {
    hintEl.textContent = catEl.value === 'DISTRACTION' ? 'I avoided it' : 'I did it';
  });

  document.getElementById('formCancelBtn').addEventListener('click', ctx.closeModal);

  document.getElementById('udaanAddForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const Category = catEl.value;
    const Habit = document.getElementById('habitName').value.trim();
    const DateVal = document.getElementById('habitDate').value;
    const Done = document.getElementById('habitDone').checked;

    if (!Category || !Habit || !DateVal) {
      ctx.showToast('Please fill Category, Habit, and Date.', true);
      return;
    }

    await submitItems('Habits', [{ Category, Habit, Date: DateVal, Done }], 'Habit saved!', ctx);
  });
}

/* ============================================================================
   H) MY NOTE BOOK ADD FORM (Any date allowed per Rule 2)
   ========================================================================== */
function renderNotebookForm(today, ctx) {
  ctx.openModal(
    'Add Note — My Note Book',
    `
      <form id="udaanAddForm" class="udaan-form" novalidate>
        <div class="form-group">
          <label class="field-label" for="noteDate">Date *</label>
          <input id="noteDate" type="date" class="text-input" value="${today}" required />
        </div>

        <div class="form-group">
          <label class="field-label" for="noteBody">Note *</label>
          <textarea id="noteBody" class="text-input text-area" rows="5" placeholder="Write your reflection, affirmation, or note..." required></textarea>
        </div>

        <div class="form-actions">
          <button type="button" id="formCancelBtn" class="btn btn-secondary">Cancel</button>
          <button type="submit" id="formSaveBtn" class="btn btn-primary">Save</button>
        </div>
      </form>
    `
  );

  document.getElementById('formCancelBtn').addEventListener('click', ctx.closeModal);

  document.getElementById('udaanAddForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const DateVal = document.getElementById('noteDate').value;
    const Note = document.getElementById('noteBody').value.trim();

    if (!DateVal || !Note) {
      ctx.showToast('Both Date and Note are required.', true);
      return;
    }

    await submitItems('My Note Book', [{ Date: DateVal, Note }], 'Note saved!', ctx);
  });
}

/* ============================================================================
   SHARED SUBMIT HELPER (Handles online save + offline pending queue)
   ========================================================================== */
async function submitItems(category, items, successMsg, ctx) {
  const saveBtn = document.getElementById('formSaveBtn') || document.getElementById('formSaveAllBtn');
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';
  }

  const res = await Api.createRecords(category, items);
  if (res.ok) {
    ctx.closeModal();
    ctx.showToast(res.queued ? 'Offline: queued to sync automatically.' : successMsg);
    if (typeof ctx.onSaved === 'function') {
      ctx.onSaved(category);
    }
  } else {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save';
    }
    ctx.showToast(res.error || 'Could not save entry.', true);
  }
}
