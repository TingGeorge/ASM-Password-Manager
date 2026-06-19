let entries = [];
let selectedId = null;
let currentEntry = null;
let passwordVisible = false;
let editingId = null;
let generatedPassword = '';
let currentCategory = 'all';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

function showModal(id) {
  $(id).classList.remove('hidden');
}

function hideModal(id) {
  $(id).classList.add('hidden');
}

function showError(elId, msg) {
  const el = $(elId);
  el.textContent = msg;
  el.classList.remove('hidden');
}

function hideError(elId) {
  $(elId).classList.add('hidden');
}

async function init() {
  setLanguage(currentLang);

  $('#lang-en').addEventListener('click', () => setLanguage('en'));
  $('#lang-zh').addEventListener('click', () => setLanguage('zh-TW'));

  $('#btn-setup-submit').addEventListener('click', handleSetup);
  $('#btn-unlock-submit').addEventListener('click', handleUnlock);
  $('#btn-lock').addEventListener('click', handleLock);
  $('#btn-add').addEventListener('click', () => openEntryModal());
  $('#btn-generate').addEventListener('click', () => showModal('#modal-generate'));
  $('#btn-edit').addEventListener('click', () => openEntryModal(selectedId));
  $('#btn-delete').addEventListener('click', handleDelete);
  $('#btn-show-password').addEventListener('click', togglePasswordVisibility);
  $('#btn-copy-password').addEventListener('click', () => copyText(getSelectedPassword()));
  $('#btn-entry-save').addEventListener('click', handleEntrySave);
  $('#btn-entry-cancel').addEventListener('click', () => hideModal('#modal-entry'));
  $('#btn-gen-run').addEventListener('click', handleGenerate);
  $('#btn-gen-copy').addEventListener('click', () => copyText(generatedPassword));
  $('#btn-gen-use').addEventListener('click', handleUseGenerated);
  $('#btn-gen-close').addEventListener('click', () => hideModal('#modal-generate'));

  $('#search-input').addEventListener('input', debounce(loadEntries, 300));

  $$('#category-filters .badge-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      $$('#category-filters .badge-pill').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      currentCategory = btn.dataset.category;
      loadEntries();
    });
  });

  try {
    const status = await API.vaultStatus();
    if (!status.configured) {
      showModal('#modal-setup');
    } else if (!status.unlocked) {
      showLockedState();
      showModal('#modal-unlock');
    } else {
      await onVaultUnlocked();
    }
  } catch (e) {
    console.error(e);
  }
}

function showLockedState() {
  $('#empty-state').classList.remove('hidden');
  $('#detail-content').classList.add('hidden');
  $('#empty-state .empty-state__title').textContent = t('lockedTitle');
  $('#empty-state .empty-state__text').textContent = t('lockedHint');
  $('#btn-lock').classList.add('hidden');
  $('#btn-add').classList.add('hidden');
  $('#entry-list').innerHTML = '';
}

async function onVaultUnlocked() {
  hideModal('#modal-setup');
  hideModal('#modal-unlock');
  $('#btn-lock').classList.remove('hidden');
  $('#btn-add').classList.remove('hidden');
  $('#empty-state .empty-state__title').textContent = t('selectEntry');
  $('#empty-state .empty-state__text').textContent = t('selectEntryHint');
  await loadEntries();
}

async function handleSetup() {
  hideError('#setup-error');
  const pw = $('#setup-password').value;
  const confirm = $('#setup-confirm').value;
  if (pw.length < 4) return showError('#setup-error', t('passwordTooShort'));
  if (pw !== confirm) return showError('#setup-error', t('passwordMismatch'));
  try {
    await API.vaultSetup(pw);
    await onVaultUnlocked();
  } catch (e) {
    showError('#setup-error', e.message);
  }
}

async function handleUnlock() {
  hideError('#unlock-error');
  try {
    await API.vaultUnlock($('#unlock-password').value);
    $('#unlock-password').value = '';
    await onVaultUnlocked();
  } catch (e) {
    showError('#unlock-error', e.message);
  }
}

async function handleLock() {
  await API.vaultLock();
  selectedId = null;
  showLockedState();
  showModal('#modal-unlock');
}

async function loadEntries() {
  const params = {};
  const q = $('#search-input').value.trim();
  if (q) params.q = q;
  if (currentCategory !== 'all') params.category = currentCategory;

  try {
    entries = await API.listPasswords(params);
    renderEntryList();
  } catch (e) {
    if (e.message === 'Vault locked') {
      showLockedState();
      showModal('#modal-unlock');
    }
  }
}

function renderEntryList() {
  const list = $('#entry-list');
  list.innerHTML = '';

  if (entries.length === 0) {
    list.innerHTML = `<li class="entry-item"><span class="entry-item__subtitle">${t('noEntries')}</span></li>`;
    return;
  }

  entries.forEach((entry) => {
    const li = document.createElement('li');
    li.className = 'entry-item' + (entry.id === selectedId ? ' active' : '');
    li.innerHTML = `
      <div class="entry-item__title">${escapeHtml(entry.title || t('catGeneral'))}</div>
      <div class="entry-item__subtitle">${escapeHtml(entry.username || entry.website || '')}</div>
    `;
    li.addEventListener('click', () => selectEntry(entry.id));
    list.appendChild(li);
  });
}

async function selectEntry(id) {
  selectedId = id;
  passwordVisible = false;
  renderEntryList();

  try {
    currentEntry = await API.getPassword(id);
    const entry = currentEntry;
    $('#empty-state').classList.add('hidden');
    $('#detail-content').classList.remove('hidden');
    $('#detail-title').textContent = entry.title || '';
    $('#detail-username').textContent = entry.username || '—';
    $('#detail-website').textContent = entry.website || '—';
    $('#detail-notes').textContent = entry.notes || '—';
    updatePasswordDisplay(entry.password);
    $('#btn-show-password').textContent = t('show');
  } catch (e) {
    console.error(e);
  }
}

function updatePasswordDisplay(password) {
  const el = $('#detail-password');
  if (passwordVisible) {
    el.textContent = password || '';
  } else {
    el.textContent = '••••••••';
  }
}

function getSelectedPassword() {
  return currentEntry ? currentEntry.password : '';
}

function togglePasswordVisibility() {
  passwordVisible = !passwordVisible;
  if (currentEntry) {
    updatePasswordDisplay(currentEntry.password);
    $('#btn-show-password').textContent = passwordVisible ? t('hide') : t('show');
  }
}

function openEntryModal(id) {
  editingId = id || null;
  hideError('#entry-error');
  $('#entry-modal-title').textContent = id ? t('editEntry') : t('addEntry');

  if (id) {
    const entry = entries.find((e) => e.id === id);
    $('#entry-title').value = entry.title || '';
    $('#entry-username').value = entry.username || '';
    $('#entry-password').value = entry.password || '';
    $('#entry-website').value = entry.website || '';
    $('#entry-notes').value = entry.notes || '';
    $('#entry-category').value = entry.category || 'general';
  } else {
    $('#entry-title').value = '';
    $('#entry-username').value = '';
    $('#entry-password').value = '';
    $('#entry-website').value = '';
    $('#entry-notes').value = '';
    $('#entry-category').value = 'general';
  }

  showModal('#modal-entry');
}

async function handleEntrySave() {
  hideError('#entry-error');
  const data = {
    title: $('#entry-title').value.trim(),
    username: $('#entry-username').value.trim(),
    password: $('#entry-password').value,
    website: $('#entry-website').value.trim(),
    notes: $('#entry-notes').value.trim(),
    category: $('#entry-category').value
  };

  try {
    if (editingId) {
      await API.updatePassword(editingId, data);
    } else {
      const created = await API.createPassword(data);
      selectedId = created.id;
    }
    hideModal('#modal-entry');
    await loadEntries();
    if (selectedId) await selectEntry(selectedId);
  } catch (e) {
    showError('#entry-error', e.message);
  }
}

async function handleDelete() {
  if (!selectedId) return;
  if (!confirm(t('confirmDelete'))) return;
  try {
    await API.deletePassword(selectedId);
    selectedId = null;
    $('#detail-content').classList.add('hidden');
    $('#empty-state').classList.remove('hidden');
    await loadEntries();
  } catch (e) {
    alert(e.message);
  }
}

async function handleGenerate() {
  hideError('#gen-error');
  $('#gen-preview').classList.add('hidden');
  $('#btn-gen-copy').classList.add('hidden');
  $('#btn-gen-use').classList.add('hidden');

  try {
    const result = await API.generate({
      length: parseInt($('#gen-length').value, 10) || 16,
      upper: $('#gen-upper').checked,
      lower: $('#gen-lower').checked,
      digits: $('#gen-digits').checked,
      symbols: $('#gen-symbols').checked
    });
    generatedPassword = result.password;
    $('#gen-preview').textContent = generatedPassword;
    $('#gen-preview').classList.remove('hidden');
    $('#btn-gen-copy').classList.remove('hidden');
    $('#btn-gen-use').classList.remove('hidden');
  } catch (e) {
    showError('#gen-error', e.message);
  }
}

function handleUseGenerated() {
  hideModal('#modal-generate');
  if ($('#modal-entry').classList.contains('hidden')) {
    openEntryModal();
  }
  $('#entry-password').value = generatedPassword;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  }
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function debounce(fn, ms) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

document.addEventListener('DOMContentLoaded', init);
