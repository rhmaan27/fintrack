const STORAGE_KEYS = {
  transactions: "fintrack_transactions",
  categories: "fintrack_categories",
  users: "fintrack_users",
  session: "fintrack_session"
};

function saveData(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}

function loadData(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) {
      saveData(key, fallback);
      return JSON.parse(JSON.stringify(fallback));
    }
    return JSON.parse(raw);
  } catch (error) {
    console.error("Gagal membaca data:", error);
    return JSON.parse(JSON.stringify(fallback));
  }
}

function getTransactions() {
  return loadData(STORAGE_KEYS.transactions, MOCK_TRANSACTIONS);
}

function saveTransactions(transactions) {
  saveData(STORAGE_KEYS.transactions, transactions);
}

function getCategories() {
  return loadData(STORAGE_KEYS.categories, MOCK_CATEGORIES);
}

function saveCategories(categories) {
  saveData(STORAGE_KEYS.categories, categories);
}

function getCategoryName(categoryId) {
  const category = getCategories().find(function (item) {
    return item.id === categoryId;
  });
  return category ? category.name : "Tanpa kategori";
}

// ID baru = ID terbesar yang ada + 1
function getNextId(items) {
  return items.reduce(function (max, item) {
    return Math.max(max, item.id);
  }, 0) + 1;
}

function getUsers() {
  return loadData(STORAGE_KEYS.users, MOCK_USERS);
}

function saveUsers(users) {
  saveData(STORAGE_KEYS.users, users);
}