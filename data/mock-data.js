const MOCK_CATEGORIES = [
  { id: 1, name: "Gaji",         type: "income" },
  { id: 2, name: "Uang Saku",    type: "income" },
  { id: 3, name: "Freelance",    type: "income" },
  { id: 4, name: "Makanan",      type: "expense" },
  { id: 5, name: "Transportasi", type: "expense" },
  { id: 6, name: "Belanja",      type: "expense" },
  { id: 7, name: "Tagihan",      type: "expense" },
  { id: 8, name: "Hiburan",      type: "expense" }
];

const MOCK_TRANSACTIONS = [
  { id: 1,  user_id: 1, category_id: 3, wallet_id: 1, title: "Proyek Desain",   type: "income",  amount: 400000,  description: "Proyek freelance",  transaction_date: "2026-09-28", created_at: "2026-09-28T09:00:00Z" },
  { id: 2,  user_id: 1, category_id: 2, wallet_id: 1, title: "Uang Saku",       type: "income",  amount: 1500000, description: "Kiriman bulanan",   transaction_date: "2026-10-01", created_at: "2026-10-01T08:00:00Z" },
  { id: 3,  user_id: 1, category_id: 4, wallet_id: 1, title: "Makan Siang",     type: "expense", amount: 25000,   description: "Makan di luar",     transaction_date: "2026-10-03", created_at: "2026-10-03T12:00:00Z" },
  { id: 4,  user_id: 1, category_id: 5, wallet_id: 1, title: "Ongkos Ojek",     type: "expense", amount: 18000,   description: "Ke kampus",         transaction_date: "2026-10-05", created_at: "2026-10-05T07:00:00Z" },
  { id: 5,  user_id: 1, category_id: 6, wallet_id: 1, title: "Beli Buku",       type: "expense", amount: 120000,  description: "Buku kuliah",       transaction_date: "2026-10-10", created_at: "2026-10-10T15:00:00Z" },
  { id: 6,  user_id: 1, category_id: 3, wallet_id: 1, title: "Proyek Website",  type: "income",  amount: 750000,  description: "Proyek freelance",  transaction_date: "2026-10-12", created_at: "2026-10-12T10:00:00Z" },
  { id: 7,  user_id: 1, category_id: 7, wallet_id: 1, title: "Paket Internet",  type: "expense", amount: 100000,  description: "Tagihan bulanan",   transaction_date: "2026-10-15", created_at: "2026-10-15T09:00:00Z" },
  { id: 8,  user_id: 1, category_id: 8, wallet_id: 1, title: "Nonton Bioskop",  type: "expense", amount: 50000,   description: "Bersama teman",     transaction_date: "2026-10-20", created_at: "2026-10-20T19:00:00Z" },
  { id: 9,  user_id: 1, category_id: 4, wallet_id: 1, title: "Makan Malam",     type: "expense", amount: 35000,   description: "Warung dekat kos",  transaction_date: "2026-10-27", created_at: "2026-10-27T19:30:00Z" },
  { id: 10, user_id: 1, category_id: 2, wallet_id: 1, title: "Uang Saku",       type: "income",  amount: 1500000, description: "Kiriman bulanan",   transaction_date: "2026-11-01", created_at: "2026-11-01T08:00:00Z" },
  { id: 11, user_id: 1, category_id: 4, wallet_id: 1, title: "Makan Siang",     type: "expense", amount: 25000,   description: "Makan di luar",     transaction_date: "2026-11-01", created_at: "2026-11-01T12:00:00Z" },
  { id: 12, user_id: 1, category_id: 5, wallet_id: 1, title: "Isi Bensin",      type: "expense", amount: 30000,   description: "Motor",             transaction_date: "2026-11-01", created_at: "2026-11-01T16:00:00Z" }
];

const MOCK_USERS = [
  { id: 1, name: "Pengguna Demo", email: "demo@fintrack.id", created_at: "2026-09-01T08:00:00Z" }
];