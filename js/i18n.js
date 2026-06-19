const translations = {
  en: {
    appTitle: 'Password Manager',
    searchPlaceholder: 'Search passwords...',
    allCategories: 'All',
    catGeneral: 'General',
    catWork: 'Work',
    catPersonal: 'Personal',
    catFinance: 'Finance',
    selectEntry: 'Select an entry',
    selectEntryHint: 'Choose a password from the list or add a new entry.',
    lockedTitle: 'Vault Locked',
    lockedHint: 'Unlock your vault to view and manage passwords.',
    username: 'Username',
    password: 'Password',
    website: 'Website',
    notes: 'Notes',
    title: 'Title',
    category: 'Category',
    show: 'Show',
    hide: 'Hide',
    copy: 'Copy',
    edit: 'Edit',
    delete: 'Delete',
    save: 'Save',
    cancel: 'Cancel',
    close: 'Close',
    addEntry: 'Add Entry',
    editEntry: 'Edit Entry',
    generatePassword: 'Generate Password',
    generate: 'Generate',
    lockVault: 'Lock Vault',
    setupVault: 'Set Up Vault',
    setupVaultHint: 'Create a master password to protect your vault.',
    masterPassword: 'Master Password',
    confirmPassword: 'Confirm Password',
    createVault: 'Create Vault',
    unlockVault: 'Unlock Vault',
    unlock: 'Unlock',
    length: 'Length',
    uppercase: 'Uppercase',
    lowercase: 'Lowercase',
    digits: 'Digits',
    symbols: 'Symbols',
    usePassword: 'Use in Entry',
    copied: 'Copied!',
    confirmDelete: 'Delete this entry?',
    noEntries: 'No entries found',
    passwordMismatch: 'Passwords do not match',
    passwordTooShort: 'Password must be at least 4 characters'
  },
  'zh-TW': {
    appTitle: '密碼管理器',
    searchPlaceholder: '搜尋密碼...',
    allCategories: '全部',
    catGeneral: '一般',
    catWork: '工作',
    catPersonal: '個人',
    catFinance: '財務',
    selectEntry: '選擇一筆記錄',
    selectEntryHint: '從列表中選擇密碼或新增一筆記錄。',
    lockedTitle: '保險庫已鎖定',
    lockedHint: '解鎖保險庫以檢視和管理密碼。',
    username: '使用者名稱',
    password: '密碼',
    website: '網站',
    notes: '備註',
    title: '標題',
    category: '分類',
    show: '顯示',
    hide: '隱藏',
    copy: '複製',
    edit: '編輯',
    delete: '刪除',
    save: '儲存',
    cancel: '取消',
    close: '關閉',
    addEntry: '新增記錄',
    editEntry: '編輯記錄',
    generatePassword: '產生密碼',
    generate: '產生',
    lockVault: '鎖定保險庫',
    setupVault: '設定保險庫',
    setupVaultHint: '建立主密碼以保護您的保險庫。',
    masterPassword: '主密碼',
    confirmPassword: '確認密碼',
    createVault: '建立保險庫',
    unlockVault: '解鎖保險庫',
    unlock: '解鎖',
    length: '長度',
    uppercase: '大寫字母',
    lowercase: '小寫字母',
    digits: '數字',
    symbols: '符號',
    usePassword: '用於記錄',
    copied: '已複製！',
    confirmDelete: '確定刪除此記錄？',
    noEntries: '找不到記錄',
    passwordMismatch: '密碼不一致',
    passwordTooShort: '密碼至少需要 4 個字元'
  }
};

let currentLang = localStorage.getItem('lang') || 'zh-TW';

function t(key) {
  return translations[currentLang][key] || translations.en[key] || key;
}

function setLanguage(lang) {
  currentLang = lang;
  localStorage.setItem('lang', lang);
  document.documentElement.lang = lang === 'zh-TW' ? 'zh-TW' : 'en';

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    el.textContent = t(key);
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const key = el.getAttribute('data-i18n-placeholder');
    el.placeholder = t(key);
  });

  document.getElementById('lang-en').classList.toggle('active', lang === 'en');
  document.getElementById('lang-zh').classList.toggle('active', lang === 'zh-TW');
}
