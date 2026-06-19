const API = {
  async request(path, options = {}) {
    const res = await fetch(path, {
      headers: { 'Content-Type': 'application/json' },
      ...options
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || res.statusText);
    return data;
  },

  vaultStatus() {
    return this.request('/api/vault/status');
  },

  vaultSetup(password) {
    return this.request('/api/vault/setup', {
      method: 'POST',
      body: JSON.stringify({ password })
    });
  },

  vaultUnlock(password) {
    return this.request('/api/vault/unlock', {
      method: 'POST',
      body: JSON.stringify({ password })
    });
  },

  vaultLock() {
    return this.request('/api/vault/lock', { method: 'POST' });
  },

  generate(opts) {
    return this.request('/api/generate', {
      method: 'POST',
      body: JSON.stringify(opts)
    });
  },

  listPasswords(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/api/passwords${qs ? '?' + qs : ''}`);
  },

  getPassword(id) {
    return this.request(`/api/passwords/${id}`);
  },

  createPassword(entry) {
    return this.request('/api/passwords', {
      method: 'POST',
      body: JSON.stringify(entry)
    });
  },

  updatePassword(id, entry) {
    return this.request(`/api/passwords/${id}`, {
      method: 'PUT',
      body: JSON.stringify(entry)
    });
  },

  deletePassword(id) {
    return this.request(`/api/passwords/${id}`, { method: 'DELETE' });
  }
};
