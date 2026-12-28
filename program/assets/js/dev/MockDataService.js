export const DEMO_NOTICE = 'Data demonstrasi — bukan data keuangan Anda.';

export class MockDataService {
  async getDashboardData() {
    return { isDemo: true, notice: DEMO_NOTICE };
  }
}