/**
 * DEMO MODE — Mock authentication using localStorage.
 * Used automatically when the Flask backend is unreachable.
 */

const USERS_KEY  = 'demo_users';
const TOKEN_KEY  = 'demo_token';

function getUsers() {
  try { return JSON.parse(localStorage.getItem(USERS_KEY)) || []; }
  catch { return []; }
}

function saveUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function makeFakeToken(email) {
  return btoa(JSON.stringify({ email, exp: Date.now() + 3600_000, demo: true }));
}

export function mockRegister({ name, email, password }) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      const users = getUsers();

      if (users.find(u => u.email === email)) {
        return reject({ message: 'Email already registered. Try logging in.' });
      }

      const newUser = {
        _id:    `demo_${Date.now()}`,
        name,
        email,
        role:   'user',
        avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=6366f1&color=fff&size=128`,
        email_verified: true,
        created_at: new Date().toISOString(),
      };

      users.push({ ...newUser, _password: password });
      saveUsers(users);

      resolve({ user: newUser });
    }, 800);
  });
}

export function mockLogin({ email, password }) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      const users = getUsers();
      const user  = users.find(u => u.email === email);

      if (!user)             return reject({ message: 'No account found with this email. Please register first.' });
      if (user._password !== password) return reject({ message: 'Incorrect password.' });

      const { _password, ...safeUser } = user;
      const access_token  = makeFakeToken(email);
      const refresh_token = makeFakeToken(email + '_refresh');

      localStorage.setItem('access_token',  access_token);
      localStorage.setItem('refresh_token', refresh_token);
      localStorage.setItem('user', JSON.stringify(safeUser));

      resolve({ access_token, refresh_token, user: safeUser });
    }, 700);
  });
}

export function isDemoToken(token) {
  try {
    const payload = JSON.parse(atob(token));
    return payload?.demo === true;
  } catch { return false; }
}
