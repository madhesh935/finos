import { create } from 'zustand';
import type {
  AccountRecord,
  AnomalyRecord,
  ApprovalDecisionRequest,
  ApprovalRequestRecord,
  BudgetRecord,
  BusinessCashflowResponse,
  BusinessInventoryResponse,
  BusinessInvoicesResponse,
  BusinessSalesResponse,
  ContributeGoalRequest,
  CreateBudgetRequest,
  CreateGoalRequest,
  DemoUserId,
  ExpenseSummaryResponse,
  FamilyOverviewResponse,
  FinNexusEvent,
  ForecastResponse,
  ForecastScenarioRequest,
  GoalRecord,
  InsightRecord,
  LoginResponse,
  ReplayResponse,
  SubmitTransactionRequest,
  SubmitTransactionResponse,
  TransactionRecord,
  UpdateAllowanceRequest,
  UpdateFreezeRequest,
  UpdateLimitsRequest,
  WsConnectionStatus,
} from '../types/finnexus';
import { apiClient } from '../lib/apiClient';
import {
  createInitialEventStreamState,
  type EventStreamState,
  ingestEvents,
} from '../lib/eventReducer';
import { wsClient } from '../lib/wsClient';

export type NavScreen =
  | 'command'
  | 'family'
  | 'business'
  | 'resilience'
  | 'river'
  | 'teen';

export interface ToastNotice {
  id: string;
  tone: 'info' | 'inflow' | 'warning' | 'anomaly';
  title: string;
  detail?: string;
}

interface FinNexusStoreState {
  // Auth & Navigation
  session: LoginResponse | null;
  activeScreen: NavScreen;
  demoDrawerOpen: boolean;

  // Live WebSocket & Event Stream
  wsStatus: WsConnectionStatus;
  eventStream: EventStreamState;

  // Domain Snapshots (always authoritative from backend responses)
  accounts: AccountRecord[];
  totalBalancePaise: number;
  transactions: TransactionRecord[];
  anomalies: AnomalyRecord[];
  insights: InsightRecord[];
  expenseSummary: ExpenseSummaryResponse | null;

  familyOverview: FamilyOverviewResponse | null;
  approvals: ApprovalRequestRecord[];
  budgets: BudgetRecord[];
  goals: GoalRecord[];

  businessCashflow: BusinessCashflowResponse | null;
  businessSales: BusinessSalesResponse | null;
  businessInventory: BusinessInventoryResponse | null;
  businessInvoices: BusinessInvoicesResponse | null;
  forecast: ForecastResponse | null;
  forecastScenario: ForecastScenarioRequest;

  lastReplay: ReplayResponse | null;
  simulatorRunning: boolean;
  lastEventFlashId: string | null;

  // Loading & Error states
  loading: boolean;
  error: string | null;
  simulatedPanelState: 'normal' | 'loading' | 'empty' | 'error';
  notices: ToastNotice[];

  // Actions
  login: (userId: DemoUserId) => Promise<void>;
  logout: () => void;
  setActiveScreen: (screen: NavScreen) => void;
  setDemoDrawerOpen: (open: boolean) => void;
  setSimulatedPanelState: (mode: 'normal' | 'loading' | 'empty' | 'error') => void;
  dismissNotice: (id: string) => void;
  pushNotice: (notice: Omit<ToastNotice, 'id'>) => void;

  refreshAllData: () => Promise<void>;
  refreshCoreSnapshot: () => Promise<void>;
  handleIncomingEvents: (incoming: FinNexusEvent[]) => void;

  // Mutations
  submitTransaction: (req: SubmitTransactionRequest) => Promise<SubmitTransactionResponse>;
  updateTeenAllowance: (accountId: string, req: UpdateAllowanceRequest) => Promise<void>;
  updateTeenLimits: (accountId: string, req: UpdateLimitsRequest) => Promise<void>;
  updateTeenFreeze: (accountId: string, req: UpdateFreezeRequest) => Promise<void>;
  decideApproval: (approvalId: string, req: ApprovalDecisionRequest) => Promise<void>;
  createBudget: (req: CreateBudgetRequest) => Promise<void>;
  createGoal: (req: CreateGoalRequest) => Promise<void>;
  contributeGoal: (goalId: string, req: ContributeGoalRequest) => Promise<void>;
  payInvoice: (invoiceId: string, idempotencyKey: string) => Promise<void>;
  runForecastScenario: (req: ForecastScenarioRequest) => Promise<void>;

  // Demo & Resilience Controls
  startSimulator: () => Promise<void>;
  stopSimulator: () => Promise<void>;
  stepSimulator: () => Promise<void>;
  triggerAnomaly: () => Promise<void>;
  triggerPaymentFailure: () => Promise<void>;
  runReplay: () => Promise<ReplayResponse>;
  simulateDisconnectAndHeal: () => void;
  resetSandbox: () => Promise<void>;
}

const DEFAULT_SCENARIO: ForecastScenarioRequest = {
  account_id: 'acc_business_01',
  days: 30,
  income_change_pct: 0,
  expense_change_pct: 0,
  invoice_delay_days: 0,
};

let refreshQueued = false;

export const useFinNexusStore = create<FinNexusStoreState>((set, get) => ({
  session: null,
  activeScreen: 'command',
  demoDrawerOpen: false,

  wsStatus: 'disconnected',
  eventStream: createInitialEventStreamState(),

  accounts: [],
  totalBalancePaise: 0,
  transactions: [],
  anomalies: [],
  insights: [],
  expenseSummary: null,

  familyOverview: null,
  approvals: [],
  budgets: [],
  goals: [],

  businessCashflow: null,
  businessSales: null,
  businessInventory: null,
  businessInvoices: null,
  forecast: null,
  forecastScenario: DEFAULT_SCENARIO,

  lastReplay: null,
  simulatorRunning: false,
  lastEventFlashId: null,

  loading: false,
  error: null,
  simulatedPanelState: 'normal',
  notices: [],

  pushNotice: (notice) => {
    const id = `nt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ notices: [{ id, ...notice }, ...s.notices].slice(0, 4) }));
    setTimeout(() => {
      set((s) => ({ notices: s.notices.filter((n) => n.id !== id) }));
    }, 4500);
  },

  dismissNotice: (id) => {
    set((s) => ({ notices: s.notices.filter((n) => n.id !== id) }));
  },

  setActiveScreen: (screen) => {
    const role = get().session?.role;
    if (role === 'teen' && screen !== 'teen') {
      return;
    }
    set({ activeScreen: screen });
  },

  setDemoDrawerOpen: (open) => set({ demoDrawerOpen: open }),

  setSimulatedPanelState: (mode) => set({ simulatedPanelState: mode }),

  login: async (userId) => {
    set({ loading: true, error: null });
    try {
      wsClient.disconnect();
      const loginRes = await apiClient.login(userId);
      apiClient.setAuth(loginRes.token, loginRes.user_id);

      set({
        session: loginRes,
        activeScreen: loginRes.role === 'teen' ? 'teen' : 'command',
        eventStream: createInitialEventStreamState(),
        lastReplay: null,
      });

      await get().refreshAllData();

      // Connect WebSocket with after_seq catch-up
      wsClient.connect(loginRes.token, {
        onEvents: (events) => get().handleIncomingEvents(events),
        onStatusChange: (wsStatus) => set({ wsStatus }),
        getLastSeq: () => get().eventStream.lastSeq,
      });
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Unable to authenticate with backend',
      });
    } finally {
      set({ loading: false });
    }
  },

  logout: () => {
    wsClient.disconnect();
    apiClient.setAuth(null, null);
    set({
      session: null,
      activeScreen: 'command',
      wsStatus: 'disconnected',
      demoDrawerOpen: false,
      error: null,
    });
  },

  refreshAllData: async () => {
    const session = get().session;
    if (!session) return;

    set({ loading: true, error: null });
    try {
      const isOwner = session.role === 'owner';
      const scenario = get().forecastScenario;

      const [accountsRes, txnsRes, goalsRes, eventsRes] = await Promise.all([
        apiClient.getAccounts(),
        apiClient.getTransactions(),
        apiClient.getGoals(),
        apiClient.getEvents(0),
      ]);

      const { nextState } = ingestEvents(createInitialEventStreamState(), eventsRes.events);

      if (isOwner) {
        const [
          anomaliesRes,
          insightsRes,
          expenseRes,
          familyRes,
          approvalsRes,
          budgetsRes,
          cashflowRes,
          salesRes,
          inventoryRes,
          invoicesRes,
          forecastRes,
        ] = await Promise.all([
          apiClient.getAnomalies(),
          apiClient.getInsights(),
          apiClient.getExpenseSummary('all', '2026-12'),
          apiClient.getFamilyOverview(),
          apiClient.getApprovals(),
          apiClient.getBudgets(),
          apiClient.getBusinessCashflow(),
          apiClient.getBusinessSales(),
          apiClient.getBusinessInventory(),
          apiClient.getBusinessInvoices(),
          apiClient.runForecastScenario(scenario),
        ]);

        set({
          accounts: accountsRes.accounts,
          totalBalancePaise: accountsRes.total_balance_paise,
          transactions: txnsRes.transactions,
          goals: goalsRes.goals,
          eventStream: nextState,
          anomalies: anomaliesRes.anomalies,
          insights: insightsRes.insights,
          expenseSummary: expenseRes,
          familyOverview: familyRes,
          approvals: approvalsRes.approvals,
          budgets: budgetsRes.budgets,
          businessCashflow: cashflowRes,
          businessSales: salesRes,
          businessInventory: inventoryRes,
          businessInvoices: invoicesRes,
          forecast: forecastRes,
          error: null,
        });
      } else {
        // Teen sees strictly own account, transactions, goals, and own teen profile limits
        const [familyRes, approvalsRes] = await Promise.all([
          apiClient.getFamilyOverview(),
          apiClient.getApprovals(),
        ]);
        const ownAccountId = session.account_ids[0];
        set({
          accounts: accountsRes.accounts,
          totalBalancePaise: accountsRes.total_balance_paise,
          transactions: txnsRes.transactions,
          goals: goalsRes.goals,
          eventStream: nextState,
          familyOverview: {
            ...familyRes,
            teens: familyRes.teens.filter((t) => t.account_id === ownAccountId),
          },
          approvals: approvalsRes.approvals.filter((a) => a.account_id === ownAccountId),
          anomalies: [],
          insights: [],
          budgets: [],
          error: null,
        });
      }
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to synchronize financial ledger',
      });
    } finally {
      set({ loading: false });
    }
  },

  refreshCoreSnapshot: async () => {
    const session = get().session;
    if (!session) return;
    try {
      const isOwner = session.role === 'owner';
      const [accountsRes, txnsRes, goalsRes] = await Promise.all([
        apiClient.getAccounts(),
        apiClient.getTransactions(),
        apiClient.getGoals(),
      ]);

      if (isOwner) {
        const [
          anomaliesRes,
          insightsRes,
          expenseRes,
          familyRes,
          approvalsRes,
          budgetsRes,
          cashflowRes,
          salesRes,
          invoicesRes,
        ] = await Promise.all([
          apiClient.getAnomalies(),
          apiClient.getInsights(),
          apiClient.getExpenseSummary('all', '2026-12'),
          apiClient.getFamilyOverview(),
          apiClient.getApprovals(),
          apiClient.getBudgets(),
          apiClient.getBusinessCashflow(),
          apiClient.getBusinessSales(),
          apiClient.getBusinessInvoices(),
        ]);
        set({
          accounts: accountsRes.accounts,
          totalBalancePaise: accountsRes.total_balance_paise,
          transactions: txnsRes.transactions,
          goals: goalsRes.goals,
          anomalies: anomaliesRes.anomalies,
          insights: insightsRes.insights,
          expenseSummary: expenseRes,
          familyOverview: familyRes,
          approvals: approvalsRes.approvals,
          budgets: budgetsRes.budgets,
          businessCashflow: cashflowRes,
          businessSales: salesRes,
          businessInvoices: invoicesRes,
        });
      } else {
        const [familyRes, approvalsRes] = await Promise.all([
          apiClient.getFamilyOverview(),
          apiClient.getApprovals(),
        ]);
        const ownAccountId = session.account_ids[0];
        set({
          accounts: accountsRes.accounts,
          totalBalancePaise: accountsRes.total_balance_paise,
          transactions: txnsRes.transactions,
          goals: goalsRes.goals,
          familyOverview: {
            ...familyRes,
            teens: familyRes.teens.filter((t) => t.account_id === ownAccountId),
          },
          approvals: approvalsRes.approvals.filter((a) => a.account_id === ownAccountId),
        });
      }
    } catch {
      // Keep last known authoritative snapshot on transient refresh failure
    }
  },

  handleIncomingEvents: (incoming) => {
    const { nextState, accepted } = ingestEvents(get().eventStream, incoming);
    if (accepted.length === 0) {
      set({ eventStream: nextState });
      return;
    }

    const latest = accepted[accepted.length - 1];
    set({
      eventStream: nextState,
      lastEventFlashId: latest.event_id,
    });

    // Notify on high-signal events
    for (const evt of accepted) {
      if (evt.type === 'anomaly.flagged') {
        const payload = evt.payload as { merchant?: string; score: number };
        get().pushNotice({
          tone: 'anomaly',
          title: 'Anomaly Flagged',
          detail: `${payload.merchant ?? evt.account_id} · Risk score ${Math.round(payload.score * 100)}%`,
        });
      } else if (evt.type === 'approval.requested') {
        const payload = evt.payload as { merchant?: string };
        get().pushNotice({
          tone: 'warning',
          title: 'Approval Requested',
          detail: `${payload.merchant ?? 'Teen purchase'} held for parent decision`,
        });
      } else if (evt.type === 'txn.failed') {
        const payload = evt.payload as { merchant: string; reason: string };
        get().pushNotice({
          tone: 'anomaly',
          title: 'Transaction Failed',
          detail: `${payload.merchant} · ${payload.reason}`,
        });
      }
    }

    // Coalesce backend snapshot refreshes so the UI always displays authoritative backend balances
    if (!refreshQueued) {
      refreshQueued = true;
      setTimeout(() => {
        refreshQueued = false;
        void get().refreshCoreSnapshot();
      }, 90);
    }
  },

  submitTransaction: async (req) => {
    const res = await apiClient.submitTransaction(req);
    await get().refreshCoreSnapshot();
    return res;
  },

  updateTeenAllowance: async (accountId, req) => {
    await apiClient.updateTeenAllowance(accountId, req);
    await get().refreshCoreSnapshot();
    get().pushNotice({ tone: 'info', title: 'Allowance Updated', detail: accountId });
  },

  updateTeenLimits: async (accountId, req) => {
    await apiClient.updateTeenLimits(accountId, req);
    await get().refreshCoreSnapshot();
    get().pushNotice({ tone: 'info', title: 'Spend Rules Updated', detail: accountId });
  },

  updateTeenFreeze: async (accountId, req) => {
    await apiClient.updateTeenFreeze(accountId, req);
    await get().refreshCoreSnapshot();
    get().pushNotice({
      tone: req.frozen ? 'warning' : 'inflow',
      title: req.frozen ? 'Card Frozen' : 'Card Unfrozen',
      detail: accountId,
    });
  },

  decideApproval: async (approvalId, req) => {
    await apiClient.decideApproval(approvalId, req);
    await get().refreshCoreSnapshot();
    get().pushNotice({
      tone: req.decision === 'approved' ? 'inflow' : 'anomaly',
      title: req.decision === 'approved' ? 'Purchase Approved & Posted' : 'Purchase Rejected',
      detail: `Approval ${approvalId}`,
    });
  },

  createBudget: async (req) => {
    await apiClient.createBudget(req);
    await get().refreshCoreSnapshot();
    get().pushNotice({ tone: 'inflow', title: 'Budget Created', detail: req.category });
  },

  createGoal: async (req) => {
    await apiClient.createGoal(req);
    await get().refreshCoreSnapshot();
    get().pushNotice({ tone: 'inflow', title: 'Savings Goal Created', detail: req.name });
  },

  contributeGoal: async (goalId, req) => {
    await apiClient.contributeGoal(goalId, req);
    await get().refreshCoreSnapshot();
    get().pushNotice({ tone: 'inflow', title: 'Goal Contribution Posted' });
  },

  payInvoice: async (invoiceId, idempotencyKey) => {
    await apiClient.payBusinessInvoice(invoiceId, idempotencyKey);
    const scenario = get().forecastScenario;
    const forecastRes = await apiClient.runForecastScenario(scenario);
    set({ forecast: forecastRes });
    await get().refreshCoreSnapshot();
    get().pushNotice({
      tone: 'inflow',
      title: 'Invoice Settled',
      detail: `${invoiceId} credited via submit_txn()`,
    });
  },

  runForecastScenario: async (req) => {
    set({ forecastScenario: req });
    const forecastRes = await apiClient.runForecastScenario(req);
    set({ forecast: forecastRes });
  },

  startSimulator: async () => {
    const res = await apiClient.startSimulator();
    set({ simulatorRunning: Boolean(res.simulator_running ?? true) });
    get().pushNotice({ tone: 'info', title: 'Sandbox Simulator Active', detail: res.message });
  },

  stopSimulator: async () => {
    await apiClient.stopSimulator();
    set({ simulatorRunning: false });
    get().pushNotice({ tone: 'info', title: 'Sandbox Simulator Paused' });
  },

  stepSimulator: async () => {
    const res = await apiClient.nextSimulatorStep();
    get().pushNotice({ tone: 'inflow', title: 'Sandbox Event Emitted', detail: res.message });
  },

  triggerAnomaly: async () => {
    await apiClient.triggerDemoAnomaly();
  },

  triggerPaymentFailure: async () => {
    await apiClient.triggerPaymentFailure();
  },

  runReplay: async () => {
    const replay = await apiClient.triggerReplay();
    set({ lastReplay: replay, wsStatus: replay.balances_match ? 'healed' : 'connected' });
    get().pushNotice({
      tone: replay.balances_match ? 'inflow' : 'anomaly',
      title: replay.balances_match ? 'Ledger Replay Verified' : 'Balance Mismatch Detected',
      detail: `${replay.events_replayed} events replayed in ${replay.duration_ms}ms`,
    });
    return replay;
  },

  simulateDisconnectAndHeal: () => {
    wsClient.simulateOutageAndReconnect(() => {
      void get().runReplay();
    });
  },

  resetSandbox: async () => {
    await apiClient.resetDemo();
    set({
      simulatorRunning: false,
      lastReplay: null,
      forecastScenario: DEFAULT_SCENARIO,
      simulatedPanelState: 'normal',
    });
    await get().refreshAllData();
    get().pushNotice({ tone: 'info', title: 'Sandbox Reset', detail: 'Restored deterministic seed=42' });
  },
}));
