export const DEMO_NOTICE = 'Data demonstrasi — bukan data keuangan Anda.';

const deepFreeze = (value) => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
};

const DEMO_TRANSACTIONS = deepFreeze([
  {
    id: '00000000-0000-4000-8000-000000000006', displayNo: 6, type: 'expense',
    title: 'Makan siang dan kopi', totalAmount: 45000, transactionDate: '2026-12-25', notes: null,
    unallocatedAmount: 10000,
    items: [
      { id: '00000000-0000-4000-8000-0000000000f6', displayNo: 8, description: 'Makan siang', amount: 35000, category: 'Makanan' },
    ],
  },
  {
    id: '00000000-0000-4000-8000-000000000005', displayNo: 5, type: 'expense',
    title: 'Buku kuliah', totalAmount: 250000, transactionDate: '2026-12-22', notes: null,
    unallocatedAmount: 0,
    items: [
      { id: '00000000-0000-4000-8000-0000000000f5', displayNo: 7, description: 'Buku kuliah', amount: 250000, category: 'Pendidikan' },
    ],
  },
  {
    id: '00000000-0000-4000-8000-000000000004', displayNo: 4, type: 'income',
    title: 'Proyek desain', totalAmount: 500000, transactionDate: '2026-12-15', notes: null,
    unallocatedAmount: 0,
    items: [
      { id: '00000000-0000-4000-8000-0000000000f4', displayNo: 6, description: 'Proyek desain', amount: 500000, category: 'Bisnis' },
    ],
  },
  {
    id: '00000000-0000-4000-8000-000000000003', displayNo: 3, type: 'expense',
    title: 'Makan dan bensin', totalAmount: 300000, transactionDate: '2026-12-10', notes: null,
    unallocatedAmount: 0,
    items: [
      { id: '00000000-0000-4000-8000-0000000000e1', displayNo: 3, description: 'Bensin', amount: 150000, category: 'Transportasi' },
      { id: '00000000-0000-4000-8000-0000000000e2', displayNo: 4, description: 'Makan', amount: 100000, category: 'Makanan' },
      { id: '00000000-0000-4000-8000-0000000000e3', displayNo: 5, description: 'Nonton', amount: 50000, category: 'Hiburan' },
    ],
  },
  {
    id: '00000000-0000-4000-8000-000000000002', displayNo: 2, type: 'expense',
    title: 'Bayar kos', totalAmount: 800000, transactionDate: '2026-12-03', notes: null,
    unallocatedAmount: 0,
    items: [
      { id: '00000000-0000-4000-8000-0000000000f2', displayNo: 2, description: 'Bayar kos', amount: 800000, category: 'Tagihan' },
    ],
  },
  {
    id: '00000000-0000-4000-8000-000000000001', displayNo: 1, type: 'income',
    title: 'Gaji Desember', totalAmount: 3000000, transactionDate: '2026-12-01', notes: null,
    unallocatedAmount: 0,
    items: [
      { id: '00000000-0000-4000-8000-0000000000f1', displayNo: 1, description: 'Gaji Desember', amount: 3000000, category: 'Gaji' },
    ],
  },
]);

const DEMO_CATEGORIES = deepFreeze({
  expense: [
    'Makanan',
    'Transportasi',
    'Hiburan',
    'Kebutuhan Pribadi',
    'Pendidikan',
    'Kesehatan',
    'Tagihan',
    'Belum Dikategorikan',
  ],
  income: ['Gaji', 'Bonus', 'Hadiah', 'Bisnis', 'Investasi', 'Lainnya'],
});

const DEMO_PROFILE = deepFreeze({
  displayName: 'Pengguna Demo',
  openingBalance: 500000,
  trackingStartDate: '2026-12-01',
  oldestActiveTransactionDate: '2026-12-01',
  today: '2026-12-25',
});

const DEMO_SUMMARY = deepFreeze({
  openingBalance: 500000,
  totalIncome: 3500000,
  totalExpense: 1395000,
  currentBalance: 2605000,
  todayExpense: 45000,
});

const DEMO_CATEGORY_SPENDING = deepFreeze([
  { category: 'Tagihan', amount: 800000 },
  { category: 'Pendidikan', amount: 250000 },
  { category: 'Transportasi', amount: 150000 },
  { category: 'Makanan', amount: 135000 },
  { category: 'Hiburan', amount: 50000 },
  { category: 'Belum Dikategorikan', amount: 10000 },
]);

const DEMO_REPORTS = deepFreeze({
  daily: {
    period: 'daily',
    label: 'Harian — 25 Des 2026',
    totalIncome: 0,
    totalExpense: 45000,
    netCashflow: -45000,
    expenseByCategory: [
      { category: 'Makanan', amount: 35000 },
      { category: 'Belum Dikategorikan', amount: 10000 },
    ],
    incomeByCategory: [],
  },
  weekly: {
    period: 'weekly',
    label: 'Mingguan — 22 sampai 25 Des 2026',
    totalIncome: 0,
    totalExpense: 295000,
    netCashflow: -295000,
    expenseByCategory: [
      { category: 'Pendidikan', amount: 250000 },
      { category: 'Makanan', amount: 35000 },
      { category: 'Belum Dikategorikan', amount: 10000 },
    ],
    incomeByCategory: [],
  },
  monthly: {
    period: 'monthly',
    label: 'Bulanan — Desember 2026',
    totalIncome: 3500000,
    totalExpense: 1395000,
    netCashflow: 2105000,
    expenseByCategory: [
      { category: 'Tagihan', amount: 800000 },
      { category: 'Pendidikan', amount: 250000 },
      { category: 'Transportasi', amount: 150000 },
      { category: 'Makanan', amount: 135000 },
      { category: 'Hiburan', amount: 50000 },
      { category: 'Belum Dikategorikan', amount: 10000 },
    ],
    incomeByCategory: [
      { category: 'Gaji', amount: 3000000 },
      { category: 'Bisnis', amount: 500000 },
    ],
  },
});

const DEMO_CASHFLOW = deepFreeze([
  { label: 'Minggu 1', income: 3000000, expense: 800000 },
  { label: 'Minggu 2', income: 0, expense: 300000 },
  { label: 'Minggu 3', income: 500000, expense: 0 },
  { label: 'Minggu 4', income: 0, expense: 295000 },
]);

const DEMO_ANALYSIS = deepFreeze({
  status: 'sample',
  observedDays: 24,
  avg7: 35714,
  avg30: 56250,
  baseline: 43929,
  estimatedDays: 60,
  reliability: 'Rendah',
  reliabilityNotes: [
    'Jumlah hari pengamatan 24 hari: tingkat Sedang.',
    'Pengeluaran harian sangat bervariasi (CV 3,07): tingkat Rendah.',
    'Tingkat akhir mengikuti yang lebih rendah.',
  ],
  dayPattern: [
    { day: 'Senin', factor: 1 },
    { day: 'Selasa', factor: 1 },
    { day: 'Rabu', factor: 1 },
    { day: 'Kamis', factor: 1 },
    { day: 'Jumat', factor: 1 },
    { day: 'Sabtu', factor: 1 },
    { day: 'Minggu', factor: 1 },
  ],
});

const DEMO_RESILIENCE = deepFreeze({
  status: 'sample',
  estimatedDays: 60,
  reliability: 'Rendah',
});

export class MockDataService {
  #copy(value) {
    return structuredClone(value);
  }

  async getRecentTransactions(limit = 5) {
    return this.#copy(DEMO_TRANSACTIONS.slice(0, limit));
  }

  async getTransactions({ type, from, to } = {}) {
    const matches = DEMO_TRANSACTIONS.filter(
      (transaction) =>
        (!type || transaction.type === type) &&
        (!from || transaction.transactionDate >= from) &&
        (!to || transaction.transactionDate <= to),
    );
    return this.#copy(matches);
  }

  async getTransactionById(id) {
    const found = DEMO_TRANSACTIONS.find((transaction) => transaction.id === id);
    return found ? this.#copy(found) : null;
  }

  async getCategories() {
    return this.#copy(DEMO_CATEGORIES);
  }

  async getProfile() {
    return this.#copy(DEMO_PROFILE);
  }

  async getSummary() {
    return this.#copy(DEMO_SUMMARY);
  }

  async getCategorySpending() {
    return this.#copy(DEMO_CATEGORY_SPENDING);
  }

  async getReport(period) {
    const report = DEMO_REPORTS[period];
    return report ? this.#copy(report) : null;
  }

  async getCashflow() {
    return this.#copy(DEMO_CASHFLOW);
  }

  async getAnalysis() {
    return this.#copy(DEMO_ANALYSIS);
  }

  async getResilience() {
    return this.#copy(DEMO_RESILIENCE);
  }

  async getDashboardData() {
    const [summary, recentTransactions, categorySpending, cashflow, resilience] = await Promise.all([
      this.getSummary(),
      this.getRecentTransactions(),
      this.getCategorySpending(),
      this.getCashflow(),
      this.getResilience(),
    ]);
    return {
      isDemo: true,
      notice: DEMO_NOTICE,
      summary,
      recentTransactions,
      categorySpending,
      cashflow,
      resilience,
    };
  }
}