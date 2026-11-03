const AUTH_MIN_PASSWORD = 8;

/* sesi (simulasi) */

function getSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.session);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    return null;
  }
}

// hanya data non-sensitif yang disimpan. Tidak ada password atau token.
function saveSession(user) {
  localStorage.setItem(STORAGE_KEYS.session, JSON.stringify({
    user_id: user.id,
    name: user.name,
    email: user.email
  }));
}

function clearSession() {
  localStorage.removeItem(STORAGE_KEYS.session);
}

// dipanggil di halaman aplikasi (folder pages/)
function requireLogin() {
  if (getSession()) return true;
  window.location.href = "../login.html";
  return false;
}

function logout() {
  clearSession();
  window.location.href = "../login.html";
}

// dipanggil di halaman login dan register (folder utama)
function redirectIfLoggedIn() {
  if (getSession()) {
    window.location.href = "pages/dashboard.html";
  }
}

/* bantuan validasi */

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function setAuthError(name, message) {
  document.getElementById("error-" + name).textContent = message;
  document.getElementById("field-" + name).setAttribute("aria-invalid", message ? "true" : "false");
}

function showAuthAlert(message) {
  const box = document.getElementById("auth-alert");
  document.getElementById("auth-alert-text").textContent = message;
  box.hidden = message === "";
}

/* login */

function validateLoginForm(email, password) {
  const errors = {};

  if (email === "") {
    errors.email = "Email wajib diisi.";
  } else if (!isValidEmail(email)) {
    errors.email = "Format email tidak valid.";
  }

  if (password === "") {
    errors.password = "Password wajib diisi.";
  } else if (password.length < AUTH_MIN_PASSWORD) {
    errors.password = "Password minimal " + AUTH_MIN_PASSWORD + " karakter.";
  }

  return errors;
}

function handleLogin(event) {
  event.preventDefault();

  const email = document.getElementById("field-email").value.trim();
  const password = document.getElementById("field-password").value;

  const errors = validateLoginForm(email, password);
  ["email", "password"].forEach(function (name) {
    setAuthError(name, errors[name] || "");
  });
  showAuthAlert("");
  if (Object.keys(errors).length > 0) return;

  const user = getUsers().find(function (item) {
    return item.email.toLowerCase() === email.toLowerCase();
  });

  if (!user) {
    showAuthAlert("Email belum terdaftar. Silakan daftar terlebih dahulu.");
    return;
  }

  // simulasi: password tidak dicocokkan karena memang tidak pernah disimpan.
  // pencocokan password yang sebenarnya dikerjakan backend nanti.
  saveSession(user);
  window.location.href = "pages/dashboard.html";
}

/* register */

function validateRegisterForm(name, email, password, confirm) {
  const errors = {};

  if (name === "") {
    errors.name = "Nama wajib diisi.";
  } else if (name.length < 2 || name.length > 50) {
    errors.name = "Nama harus 2 sampai 50 karakter.";
  }

  if (email === "") {
    errors.email = "Email wajib diisi.";
  } else if (!isValidEmail(email)) {
    errors.email = "Format email tidak valid.";
  }

  if (password === "") {
    errors.password = "Password wajib diisi.";
  } else if (password.length < AUTH_MIN_PASSWORD) {
    errors.password = "Password minimal " + AUTH_MIN_PASSWORD + " karakter.";
  }

  if (confirm === "") {
    errors.confirm = "Konfirmasi password wajib diisi.";
  } else if (confirm !== password) {
    errors.confirm = "Konfirmasi password tidak sama.";
  }

  return errors;
}

function handleRegister(event) {
  event.preventDefault();

  const name = document.getElementById("field-name").value.trim();
  const email = document.getElementById("field-email").value.trim();
  const password = document.getElementById("field-password").value;
  const confirm = document.getElementById("field-confirm").value;

  const errors = validateRegisterForm(name, email, password, confirm);
  ["name", "email", "password", "confirm"].forEach(function (field) {
    setAuthError(field, errors[field] || "");
  });
  if (Object.keys(errors).length > 0) return;

  const users = getUsers();
  const exists = users.some(function (item) {
    return item.email.toLowerCase() === email.toLowerCase();
  });

  if (exists) {
    setAuthError("email", "Email ini sudah terdaftar.");
    return;
  }

  // password sengaja TIDAK ikut disimpan
  const newUser = {
    id: getNextId(users),
    name: name,
    email: email,
    created_at: new Date().toISOString()
  };

  users.push(newUser);
  saveUsers(users);
  saveSession(newUser);
  window.location.href = "pages/dashboard.html";
}

/* memasang form (hanya di halaman login/register) */

document.addEventListener("DOMContentLoaded", function () {
  const loginForm = document.getElementById("login-form");
  const registerForm = document.getElementById("register-form");

  if (loginForm) {
    redirectIfLoggedIn();
    loginForm.addEventListener("submit", handleLogin);
  }

  if (registerForm) {
    redirectIfLoggedIn();
    registerForm.addEventListener("submit", handleRegister);
  }
});