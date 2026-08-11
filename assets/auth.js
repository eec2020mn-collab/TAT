// ============================================================
// Auth: нэвтрэх, хэрэглэгчийн эрх, User management
// ============================================================

(function() {
  const USERS_KEY = 'sch_users';
  const SESSION_KEY = 'sch_session';

  // Default хэрэглэгчид
  const DEFAULT_USERS = [
    {
      id: 'u_admin',
      username: 'admin',
      password: 'admin123',
      role: 'admin',
      displayName: 'Ерөнхий админ',
      createdAt: '2026-08-01T00:00:00Z'
    },
    {
      id: 'u_subadmin',
      username: 'zaahzh',
      password: 'zaahzh123',
      role: 'subadmin',
      displayName: 'Заах ажлын менежер',
      createdAt: '2026-08-01T00:00:00Z'
    }
  ];

  function loadUsers() {
    try {
      const raw = localStorage.getItem(USERS_KEY);
      if (!raw) {
        localStorage.setItem(USERS_KEY, JSON.stringify(DEFAULT_USERS));
        return [...DEFAULT_USERS];
      }
      return JSON.parse(raw);
    } catch {
      return [...DEFAULT_USERS];
    }
  }

  function saveUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }

  function currentUser() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const session = JSON.parse(raw);
      const users = loadUsers();
      const u = users.find(x => x.id === session.userId);
      return u || null;
    } catch {
      return null;
    }
  }

  function login(username, password) {
    const users = loadUsers();
    const u = users.find(x => x.username === username && x.password === password);
    if (!u) return { ok: false, error: 'Хэрэглэгчийн нэр эсвэл нууц үг буруу байна' };
    localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: u.id, loginAt: new Date().toISOString() }));
    return { ok: true, user: u };
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
  }

  function isAdmin() {
    const u = currentUser();
    return u && u.role === 'admin';
  }

  function canEdit() {
    const u = currentUser();
    return u && (u.role === 'admin' || u.role === 'subadmin');
  }

  function canManageUsers() {
    return isAdmin();
  }

  function createUser(data) {
    if (!canManageUsers()) return { ok: false, error: 'Танд эрх байхгүй' };
    const users = loadUsers();
    if (users.some(u => u.username === data.username)) {
      return { ok: false, error: 'Энэ нэвтрэх нэр аль хэдийн бүртгэлтэй байна' };
    }
    if (!data.username || !data.password) {
      return { ok: false, error: 'Хэрэглэгчийн нэр, нууц үг заавал байх ёстой' };
    }
    const newUser = {
      id: 'u_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      username: data.username.trim(),
      password: data.password,
      role: data.role || 'subadmin',
      displayName: data.displayName?.trim() || data.username,
      createdAt: new Date().toISOString()
    };
    users.push(newUser);
    saveUsers(users);
    return { ok: true, user: newUser };
  }

  function updateUser(id, patch) {
    if (!canManageUsers()) return { ok: false, error: 'Танд эрх байхгүй' };
    const users = loadUsers();
    const idx = users.findIndex(u => u.id === id);
    if (idx === -1) return { ok: false, error: 'Хэрэглэгч олдсонгүй' };
    if (patch.username && patch.username !== users[idx].username) {
      if (users.some(u => u.username === patch.username && u.id !== id)) {
        return { ok: false, error: 'Энэ нэвтрэх нэр давхардаж байна' };
      }
    }
    users[idx] = { ...users[idx], ...patch };
    saveUsers(users);
    return { ok: true, user: users[idx] };
  }

  function deleteUser(id) {
    if (!canManageUsers()) return { ok: false, error: 'Танд эрх байхгүй' };
    if (id === 'u_admin') return { ok: false, error: 'Гол админ хэрэглэгчийг устгах боломжгүй' };
    const cu = currentUser();
    if (cu && cu.id === id) return { ok: false, error: 'Өөрийгөө устгах боломжгүй' };
    const users = loadUsers().filter(u => u.id !== id);
    saveUsers(users);
    return { ok: true };
  }

  window.Auth = {
    loadUsers, currentUser, login, logout,
    isAdmin, canEdit, canManageUsers,
    createUser, updateUser, deleteUser,
    DEFAULT_USERS,
  };
})();
