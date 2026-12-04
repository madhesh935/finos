/**
 * FinNexus OS — Unified API Client Interface
 * Toggle between MockApiClient (local fixtures) and RealApiClient (FastAPI backend)
 * via VITE_USE_MOCKS / NEXT_PUBLIC_USE_MOCKS with zero component changes.
 */

import type {
  AccountsResponse,
  AnomaliesResponse,
  ApprovalDecisionRequest,
  ApprovalRequestRecord,
  ApprovalsResponse,
  BudgetRecord,
  BudgetsResponse,
  BusinessCashflowResponse,
  BusinessInventoryResponse,
  BusinessInvoicesResponse,
  BusinessSalesResponse,
  ContributeGoalRequest,
  CreateBudgetRequest,
  CreateGoalRequest,
  DemoActionResponse,
  DemoUserId,
  EventsResponse,
  ExpenseSummaryResponse,
  FamilyOverviewResponse,
  ForecastResponse,
  ForecastScenarioRequest,
  GoalRecord,
  GoalsResponse,
  InsightsResponse,
  InvoiceRecord,
  LoginResponse,
  ReplayResponse,
  SubmitTransactionRequest,
  SubmitTransactionResponse,
  TeenProfile,
  TransactionsResponse,
  UpdateAllowanceRequest,
  UpdateFreezeRequest,
  UpdateLimitsRequest,
} from '../types/finnexus';
import { mockBackendSingleton } from './mockBackend';

export interface FinNexusApiClient {
  setAuth(token: string | null, userId: DemoUserId | null): void;

  // Person 2 (/core)
  login(userId: DemoUserId): Promise<LoginResponse>;
  getAccounts(): Promise<AccountsResponse>;
  getTransactions(accountId?: string): Promise<TransactionsResponse>;
  submitTransaction(req: SubmitTransactionRequest): Promise<SubmitTransactionResponse>;
  getEvents(afterSeq?: number): Promise<EventsResponse>;
  getAnomalies(accountId?: string): Promise<AnomaliesResponse>;
  getForecast(accountId: string, days?: number): Promise<ForecastResponse>;
  runForecastScenario(req: ForecastScenarioRequest): Promise<ForecastResponse>;
  triggerDemoAnomaly(): Promise<DemoActionResponse>;
  triggerPaymentFailure(): Promise<DemoActionResponse>;
  triggerReplay(): Promise<ReplayResponse>;

  // Person 3 (/family)
  getFamilyOverview(): Promise<FamilyOverviewResponse>;
  updateTeenAllowance(accountId: string, req: UpdateAllowanceRequest): Promise<TeenProfile>;
  updateTeenLimits(accountId: string, req: UpdateLimitsRequest): Promise<TeenProfile>;
  updateTeenFreeze(accountId: string, req: UpdateFreezeRequest): Promise<TeenProfile>;
  getApprovals(status?: string): Promise<ApprovalsResponse>;
  decideApproval(
    approvalId: string,
    req: ApprovalDecisionRequest,
  ): Promise<{ approval: ApprovalRequestRecord; txn_result: SubmitTransactionResponse }>;
  getExpenseSummary(accountId?: string, month?: string): Promise<ExpenseSummaryResponse>;
  getBudgets(): Promise<BudgetsResponse>;
  createBudget(req: CreateBudgetRequest): Promise<BudgetRecord>;
  getGoals(): Promise<GoalsResponse>;
  createGoal(req: CreateGoalRequest): Promise<GoalRecord>;
  contributeGoal(goalId: string, req: ContributeGoalRequest): Promise<GoalRecord>;
  resetDemo(): Promise<DemoActionResponse>;

  // Person 4 (/business)
  getBusinessCashflow(from?: string, to?: string): Promise<BusinessCashflowResponse>;
  getBusinessSales(): Promise<BusinessSalesResponse>;
  getBusinessInventory(): Promise<BusinessInventoryResponse>;
  getBusinessInvoices(status?: string): Promise<BusinessInvoicesResponse>;
  payBusinessInvoice(
    invoiceId: string,
    idempotencyKey: string,
  ): Promise<{ invoice: InvoiceRecord; txn_result: SubmitTransactionResponse }>;
  getInsights(accountId?: string): Promise<InsightsResponse>;
  startSimulator(): Promise<DemoActionResponse>;
  stopSimulator(): Promise<DemoActionResponse>;
  nextSimulatorStep(): Promise<DemoActionResponse>;
}

const envObj = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};

export const USE_MOCKS: boolean =
  (envObj.VITE_USE_MOCKS ?? envObj.NEXT_PUBLIC_USE_MOCKS ?? 'true') !== 'false';

export const API_BASE_URL: string =
  envObj.VITE_API_BASE_URL ?? 'http://localhost:8000';

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

class MockApiClient implements FinNexusApiClient {
  private currentUserId: DemoUserId = 'user_owner';

  setAuth(_token: string | null, userId: DemoUserId | null): void {
    if (userId) this.currentUserId = userId;
  }

  async login(userId: DemoUserId): Promise<LoginResponse> {
    await delay(40);
    this.currentUserId = userId;
    return mockBackendSingleton.login(userId);
  }

  async getAccounts(): Promise<AccountsResponse> {
    return mockBackendSingleton.getAccounts(this.currentUserId);
  }

  async getTransactions(accountId?: string): Promise<TransactionsResponse> {
    return mockBackendSingleton.getTransactions(this.currentUserId, accountId);
  }

  async submitTransaction(req: SubmitTransactionRequest): Promise<SubmitTransactionResponse> {
    await delay(60);
    return mockBackendSingleton.submitTransaction(req);
  }

  async getEvents(afterSeq = 0): Promise<EventsResponse> {
    return mockBackendSingleton.getEvents(afterSeq);
  }

  async getAnomalies(accountId?: string): Promise<AnomaliesResponse> {
    return mockBackendSingleton.getAnomalies(accountId);
  }

  async getForecast(accountId: string, days = 30): Promise<ForecastResponse> {
    return mockBackendSingleton.computeForecast(
      {
        account_id: accountId,
        days,
        income_change_pct: 0,
        expense_change_pct: 0,
        invoice_delay_days: 0,
      },
      false,
    );
  }

  async runForecastScenario(req: ForecastScenarioRequest): Promise<ForecastResponse> {
    return mockBackendSingleton.computeForecast(req, true);
  }

  async triggerDemoAnomaly(): Promise<DemoActionResponse> {
    return mockBackendSingleton.triggerDemoAnomaly();
  }

  async triggerPaymentFailure(): Promise<DemoActionResponse> {
    return mockBackendSingleton.armPaymentFailure();
  }

  async triggerReplay(): Promise<ReplayResponse> {
    await delay(80);
    return mockBackendSingleton.runLedgerReplay();
  }

  async getFamilyOverview(): Promise<FamilyOverviewResponse> {
    return mockBackendSingleton.getFamilyOverview();
  }

  async updateTeenAllowance(accountId: string, req: UpdateAllowanceRequest): Promise<TeenProfile> {
    return mockBackendSingleton.updateTeenAllowance(accountId, req);
  }

  async updateTeenLimits(accountId: string, req: UpdateLimitsRequest): Promise<TeenProfile> {
    return mockBackendSingleton.updateTeenLimits(accountId, req);
  }

  async updateTeenFreeze(accountId: string, req: UpdateFreezeRequest): Promise<TeenProfile> {
    return mockBackendSingleton.updateTeenFreeze(accountId, req);
  }

  async getApprovals(status?: string): Promise<ApprovalsResponse> {
    return mockBackendSingleton.getApprovals(status);
  }

  async decideApproval(approvalId: string, req: ApprovalDecisionRequest) {
    return mockBackendSingleton.decideApproval(approvalId, req);
  }

  async getExpenseSummary(accountId?: string, month?: string): Promise<ExpenseSummaryResponse> {
    return mockBackendSingleton.getExpenseSummary(accountId, month);
  }

  async getBudgets(): Promise<BudgetsResponse> {
    return mockBackendSingleton.getBudgets();
  }

  async createBudget(req: CreateBudgetRequest): Promise<BudgetRecord> {
    return mockBackendSingleton.createBudget(req);
  }

  async getGoals(): Promise<GoalsResponse> {
    return mockBackendSingleton.getGoals(this.currentUserId);
  }

  async createGoal(req: CreateGoalRequest): Promise<GoalRecord> {
    return mockBackendSingleton.createGoal(req);
  }

  async contributeGoal(goalId: string, req: ContributeGoalRequest): Promise<GoalRecord> {
    return mockBackendSingleton.contributeGoal(goalId, req);
  }

  async resetDemo(): Promise<DemoActionResponse> {
    return mockBackendSingleton.resetToSeed();
  }

  async getBusinessCashflow(from?: string, to?: string): Promise<BusinessCashflowResponse> {
    return mockBackendSingleton.getBusinessCashflow(from, to);
  }

  async getBusinessSales(): Promise<BusinessSalesResponse> {
    return mockBackendSingleton.getBusinessSales();
  }

  async getBusinessInventory(): Promise<BusinessInventoryResponse> {
    return mockBackendSingleton.getBusinessInventory();
  }

  async getBusinessInvoices(status?: string): Promise<BusinessInvoicesResponse> {
    return mockBackendSingleton.getBusinessInvoices(status);
  }

  async payBusinessInvoice(invoiceId: string, idempotencyKey: string) {
    return mockBackendSingleton.payBusinessInvoice(invoiceId, idempotencyKey);
  }

  async getInsights(accountId?: string): Promise<InsightsResponse> {
    return mockBackendSingleton.getInsights(accountId);
  }

  async startSimulator(): Promise<DemoActionResponse> {
    return mockBackendSingleton.startSimulator();
  }

  async stopSimulator(): Promise<DemoActionResponse> {
    return mockBackendSingleton.stopSimulator();
  }

  async nextSimulatorStep(): Promise<DemoActionResponse> {
    return mockBackendSingleton.stepSimulator();
  }
}

class RealApiClient implements FinNexusApiClient {
  private token: string | null = null;

  setAuth(token: string | null, _userId: DemoUserId | null): void {
    this.token = token;
  }

  private async request<T>(
    path: string,
    options: RequestInit = {},
    idempotencyKey?: string,
  ): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string> | undefined),
    };
    if (this.token) {
      headers.Authorization = `Bearer ${this.token}`;
    }
    if (idempotencyKey) {
      headers['Idempotency-Key'] = idempotencyKey;
    }

    const res = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => res.statusText);
      throw new Error(`API ${res.status}: ${text || res.statusText}`);
    }
    return (await res.json()) as T;
  }

  login(userId: DemoUserId): Promise<LoginResponse> {
    return this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ user_id: userId }),
    });
  }

  getAccounts(): Promise<AccountsResponse> {
    return this.request('/accounts');
  }

  getTransactions(accountId?: string): Promise<TransactionsResponse> {
    const q = accountId && accountId !== 'all' ? `?account_id=${encodeURIComponent(accountId)}` : '';
    return this.request(`/transactions${q}`);
  }

  submitTransaction(req: SubmitTransactionRequest): Promise<SubmitTransactionResponse> {
    return this.request(
      '/transactions',
      { method: 'POST', body: JSON.stringify(req) },
      req.idempotency_key,
    );
  }

  getEvents(afterSeq = 0): Promise<EventsResponse> {
    return this.request(`/events?after_seq=${afterSeq}`);
  }

  getAnomalies(accountId?: string): Promise<AnomaliesResponse> {
    const q = accountId && accountId !== 'all' ? `?account_id=${encodeURIComponent(accountId)}` : '';
    return this.request(`/anomalies${q}`);
  }

  getForecast(accountId: string, days = 30): Promise<ForecastResponse> {
    return this.request(
      `/forecast?account_id=${encodeURIComponent(accountId)}&days=${days}`,
    );
  }

  runForecastScenario(req: ForecastScenarioRequest): Promise<ForecastResponse> {
    return this.request('/forecast/scenario', {
      method: 'POST',
      body: JSON.stringify(req),
    });
  }

  triggerDemoAnomaly(): Promise<DemoActionResponse> {
    return this.request('/demo/anomaly', { method: 'POST' });
  }

  triggerPaymentFailure(): Promise<DemoActionResponse> {
    return this.request('/demo/payment-failure', { method: 'POST' });
  }

  triggerReplay(): Promise<ReplayResponse> {
    return this.request('/demo/replay', { method: 'POST' });
  }

  getFamilyOverview(): Promise<FamilyOverviewResponse> {
    return this.request('/family/overview');
  }

  updateTeenAllowance(accountId: string, req: UpdateAllowanceRequest): Promise<TeenProfile> {
    return this.request(`/family/teens/${encodeURIComponent(accountId)}/allowance`, {
      method: 'PUT',
      body: JSON.stringify(req),
    });
  }

  updateTeenLimits(accountId: string, req: UpdateLimitsRequest): Promise<TeenProfile> {
    return this.request(`/family/teens/${encodeURIComponent(accountId)}/limits`, {
      method: 'PUT',
      body: JSON.stringify(req),
    });
  }

  updateTeenFreeze(accountId: string, req: UpdateFreezeRequest): Promise<TeenProfile> {
    return this.request(`/family/teens/${encodeURIComponent(accountId)}/freeze`, {
      method: 'PUT',
      body: JSON.stringify(req),
    });
  }

  getApprovals(status?: string): Promise<ApprovalsResponse> {
    const q = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
    return this.request(`/family/approvals${q}`);
  }

  decideApproval(approvalId: string, req: ApprovalDecisionRequest) {
    return this.request<{ approval: ApprovalRequestRecord; txn_result: SubmitTransactionResponse }>(
      `/family/approvals/${encodeURIComponent(approvalId)}/decision`,
      { method: 'POST', body: JSON.stringify(req) },
    );
  }

  getExpenseSummary(accountId?: string, month?: string): Promise<ExpenseSummaryResponse> {
    const params = new URLSearchParams();
    if (accountId && accountId !== 'all') params.set('account_id', accountId);
    if (month) params.set('month', month);
    const qs = params.toString();
    return this.request(`/expenses/summary${qs ? `?${qs}` : ''}`);
  }

  getBudgets(): Promise<BudgetsResponse> {
    return this.request('/budgets');
  }

  createBudget(req: CreateBudgetRequest): Promise<BudgetRecord> {
    return this.request('/budgets', {
      method: 'POST',
      body: JSON.stringify(req),
    });
  }

  getGoals(): Promise<GoalsResponse> {
    return this.request('/goals');
  }

  createGoal(req: CreateGoalRequest): Promise<GoalRecord> {
    return this.request('/goals', {
      method: 'POST',
      body: JSON.stringify(req),
    });
  }

  contributeGoal(goalId: string, req: ContributeGoalRequest): Promise<GoalRecord> {
    return this.request(
      `/goals/${encodeURIComponent(goalId)}/contribute`,
      { method: 'POST', body: JSON.stringify(req) },
      req.idempotency_key,
    );
  }

  resetDemo(): Promise<DemoActionResponse> {
    return this.request('/demo/reset', { method: 'POST' });
  }

  getBusinessCashflow(from?: string, to?: string): Promise<BusinessCashflowResponse> {
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    const qs = params.toString();
    return this.request(`/business/cashflow${qs ? `?${qs}` : ''}`);
  }

  getBusinessSales(): Promise<BusinessSalesResponse> {
    return this.request('/business/sales');
  }

  getBusinessInventory(): Promise<BusinessInventoryResponse> {
    return this.request('/business/inventory');
  }

  getBusinessInvoices(status?: string): Promise<BusinessInvoicesResponse> {
    const q = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
    return this.request(`/business/invoices${q}`);
  }

  payBusinessInvoice(invoiceId: string, idempotencyKey: string) {
    return this.request<{ invoice: InvoiceRecord; txn_result: SubmitTransactionResponse }>(
      `/business/invoices/${encodeURIComponent(invoiceId)}/pay`,
      { method: 'POST', body: JSON.stringify({ idempotency_key: idempotencyKey }) },
      idempotencyKey,
    );
  }

  getInsights(accountId?: string): Promise<InsightsResponse> {
    const q = accountId && accountId !== 'all' ? `?account_id=${encodeURIComponent(accountId)}` : '';
    return this.request(`/insights${q}`);
  }

  startSimulator(): Promise<DemoActionResponse> {
    return this.request('/demo/simulator/start', { method: 'POST' });
  }

  stopSimulator(): Promise<DemoActionResponse> {
    return this.request('/demo/simulator/stop', { method: 'POST' });
  }

  nextSimulatorStep(): Promise<DemoActionResponse> {
    return this.request('/demo/simulator/next', { method: 'POST' });
  }
}

export const apiClient: FinNexusApiClient = USE_MOCKS
  ? new MockApiClient()
  : new RealApiClient();
