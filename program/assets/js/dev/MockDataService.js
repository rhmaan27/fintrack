export const DEMO_NOTICE = 'Data demonstrasi — bukan data keuangan Anda.';

const deepFreeze = (value) => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
};

export class MockDataService {
  async getDashboardData() {
    return { isDemo: true, notice: DEMO_NOTICE };
  }
}