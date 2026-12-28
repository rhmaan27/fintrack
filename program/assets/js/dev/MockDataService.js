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
    id: '00000000-0000-4000-8000-000000000002', displayNo: 2, type: 'expense',
    title: 'Bayar kos', totalAmount: 800000, transactionDate: '2026-12-03', notes: null,
    items: [
      { id: '00000000-0000-4000-8000-0000000000f2', description: 'Bayar kos', amount: 800000, category: 'Tagihan' },
    ],
  },
  {
    id: '00000000-0000-4000-8000-000000000001', displayNo: 1, type: 'income',
    title: 'Gaji Desember', totalAmount: 3000000, transactionDate: '2026-12-01', notes: null,
    items: [
      { id: '00000000-0000-4000-8000-0000000000f1', description: 'Gaji Desember', amount: 3000000, category: 'Gaji' },
    ],
  },
]);

export class MockDataService {
  #copy(value) {
    return structuredClone(value);
  }

  async getDashboardData() {
    return { isDemo: true, notice: DEMO_NOTICE };
  }
}