/**
 * FinNexus OS — Authoritative Frontend Contract Types
 * Strictly adheres to team/person1-frontend.md shared contract.
 * All monetary amounts are integer paise (INR * 100). Format to rupees only at display time.
 */

export type UserRole = 'owner' | 'teen';

export type DemoUserId = 'user_owner' | 'user_teen_01' | 'user_teen_02' | 'user_teen_03';

export type AccountType = 'personal' | 'family_parent' | 'family_teen' | 'business';

export type Direction = 'debit' | 'credit';

export type EventSource = 'sandbox' | 'user';

export type EventType =
  | 'txn.requested'
  | 'txn.created'
  | 'txn.failed'
  | 'txn.categorized'
  | 'anomaly.flagged'
  | 'forecast.updated'
  | 'insight.created'
  | 'approval.requested'
  | 'approval.decided'
  | 'allowance.updated'
  | 'limit.updated'
  | 'account.freeze_changed'
  | 'budget.updated'
  | 'goal.updated'
  | 'invoice.updated'
  | 'inventory.moved'
  | 'replay.completed';

export interface TxnRequestedPayload {
  merchant: string;
  description: string;
}

export interface TxnCreatedPayload {
  request_event_id: string;
  merchant: string;
  category: string;
  description?: string;
}

export interface TxnFailedPayload {
  request_event_id: string;
  merchant: string;
  category: string;
  reason: string;
}

export interface TxnCategorizedPayload {
  request_event_id: string;
  category: string;
  confidence: number;
  rule: string;
}

export interface AnomalyFlaggedPayload {
  event_ref: string;
  kind: 'near_duplicate' | 'velocity_spike' | 'unusual_amount' | 'after_hours_merchant';
  score: number; // 0 to 1
  matched_event_id: string | null;
  merchant?: string;
  reason?: string;
}

export interface ForecastBandPoint {
  date: string; // YYYY-MM-DD
  p10_paise: number;
  p50_paise: number;
  p90_paise: number;
}

export interface ForecastUpdatedPayload {
  horizon_days: number;
  p10: number[];
  p50: number[];
  p90: number[];
  shortage_date: string | null;
}

export interface InsightCreatedPayload {
  insight_id?: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical';
  related_event_ids: string[];
}

export interface ApprovalRequestedPayload {
  approval_id: string;
  request_event_id: string;
  reason: string;
  merchant?: string;
  category?: string;
}

export interface ApprovalDecidedPayload {
  approval_id: string;
  request_event_id: string;
  decision: 'approved' | 'rejected';
  reason?: string;
}

export interface AllowanceUpdatedPayload {
  allowance_paise: number;
  cadence: 'weekly' | 'monthly';
}

export interface LimitUpdatedPayload {
  per_txn_limit_paise: number;
  daily_limit_paise: number;
  approval_threshold_paise: number;
  blocked_categories: string[];
}

export interface AccountFreezeChangedPayload {
  frozen: boolean;
  reason?: string;
}

export interface BudgetUpdatedPayload {
  budget_id?: string;
  category: string;
  limit: number; // paise
  spent: number; // paise
}

export interface GoalUpdatedPayload {
  goal_id?: string;
  name: string;
  target: number; // paise
  saved: number; // paise
}

export interface InvoiceUpdatedPayload {
  id: string;
  due_date: string;
  status: 'pending' | 'overdue' | 'paid';
  customer_name?: string;
}

export interface InventoryMovedPayload {
  sku: string;
  qty_delta: number;
  unit_cost_paise: number;
  name?: string;
}

export interface ReplayCompletedPayload {
  events_replayed: number;
  balances_match: boolean;
}

export type EventPayloadMap = {
  'txn.requested': TxnRequestedPayload;
  'txn.created': TxnCreatedPayload;
  'txn.failed': TxnFailedPayload;
  'txn.categorized': TxnCategorizedPayload;
  'anomaly.flagged': AnomalyFlaggedPayload;
  'forecast.updated': ForecastUpdatedPayload;
  'insight.created': InsightCreatedPayload;
  'approval.requested': ApprovalRequestedPayload;
  'approval.decided': ApprovalDecidedPayload;
  'allowance.updated': AllowanceUpdatedPayload;
  'limit.updated': LimitUpdatedPayload;
  'account.freeze_changed': AccountFreezeChangedPayload;
  'budget.updated': BudgetUpdatedPayload;
  'goal.updated': GoalUpdatedPayload;
  'invoice.updated': InvoiceUpdatedPayload;
  'inventory.moved': InventoryMovedPayload;
  'replay.completed': ReplayCompletedPayload;
};

export interface FinNexusEvent<T extends EventType = EventType> {
  seq: number;
  event_id: string;
  idempotency_key: string;
  type: T;
  account_id: string;
  account_type: AccountType;
  counterparty_account_id: string | null;
  direction: Direction | null;
  amount_paise: number | null;
  currency: 'INR';
  occurred_at: string;
  source: EventSource;
  payload: EventPayloadMap[T];
}

// ---------- Auth ----------

export interface DemoUserSummary {
  user_id: DemoUserId;
  display_name: string;
  role: UserRole;
  subtitle: string;
  account_ids: string[];
}

export interface LoginRequest {
  user_id: DemoUserId;
}

export interface LoginResponse {
  token: string;
  user_id: DemoUserId;
  display_name: string;
  role: UserRole;
  account_ids: string[];
}

// ---------- Accounts & Transactions (Person 2) ----------

export interface AccountRecord {
  account_id: string;
  owner_user_id: DemoUserId;
  name: string;
  account_type: AccountType;
  balance_paise: number;
  currency: 'INR';
  frozen: boolean;
  updated_at: string;
}

export interface AccountsResponse {
  accounts: AccountRecord[];
  total_balance_paise: number;
  as_of_seq: number;
}

export type TransactionStatus = 'posted' | 'held' | 'failed';

export interface TransactionRecord {
  request_event_id: string;
  event_id: string;
  seq: number;
  idempotency_key: string;
  account_id: string;
  account_type: AccountType;
  counterparty_account_id: string | null;
  direction: Direction;
  amount_paise: number;
  currency: 'INR';
  merchant: string;
  description: string;
  category: string;
  category_confidence: number;
  category_rule: string;
  status: TransactionStatus;
  failure_reason?: string | null;
  approval_id?: string | null;
  occurred_at: string;
  source: EventSource;
}

export interface TransactionsResponse {
  transactions: TransactionRecord[];
  as_of_seq: number;
}

export interface SubmitTransactionRequest {
  idempotency_key: string;
  account_id: string;
  counterparty_account_id?: string;
  direction: Direction;
  amount_paise: number;
  merchant: string;
  description: string;
}

export interface SubmitTransactionResponse {
  status: TransactionStatus;
  request_event_id: string;
  approval_id?: string | null;
  reason?: string | null;
  idempotent_replay?: boolean;
}

export interface EventsResponse {
  events: FinNexusEvent[];
  last_seq: number;
}

export interface AnomalyRecord {
  anomaly_id: string;
  event_ref: string;
  matched_event_id: string | null;
  account_id: string;
  merchant: string;
  amount_paise: number;
  kind: AnomalyFlaggedPayload['kind'];
  score: number;
  reason: string;
  detected_at: string;
  seq: number;
}

export interface AnomaliesResponse {
  anomalies: AnomalyRecord[];
  as_of_seq: number;
}

export interface ForecastResponse {
  account_id: string;
  horizon_days: number;
  opening_balance_paise: number;
  shortage_date: string | null;
  minimum_p10_paise: number;
  series: ForecastBandPoint[];
  assumptions: {
    income_change_pct: number;
    expense_change_pct: number;
    invoice_delay_days: number;
  };
}

export interface ForecastScenarioRequest {
  account_id: string;
  days: number;
  income_change_pct: number;
  expense_change_pct: number;
  invoice_delay_days: number;
}

export interface ReplayAccountComparison {
  account_id: string;
  name: string;
  stored_balance_paise: number;
  replayed_balance_paise: number;
  matches: boolean;
}

export interface ReplayResponse {
  events_replayed: number;
  balances_match: boolean;
  duration_ms: number;
  comparisons: ReplayAccountComparison[];
  event_seq: number;
}

// ---------- Family, Budgets & Goals (Person 3) ----------

export interface TeenStreakBadge {
  id: string;
  label: string;
  description: string;
  earned: boolean;
  progress_pct: number;
}

export interface TeenProfile {
  user_id: Exclude<DemoUserId, 'user_owner'>;
  account_id: string;
  name: string;
  age: number;
  balance_paise: number;
  allowance_paise: number;
  allowance_cadence: 'weekly' | 'monthly';
  per_txn_limit_paise: number;
  daily_limit_paise: number;
  approval_threshold_paise: number;
  daily_spent_paise: number;
  blocked_categories: string[];
  frozen: boolean;
  saving_streak_days: number;
  badges: TeenStreakBadge[];
}

export interface FamilyOverviewResponse {
  parent_account: AccountRecord;
  teens: TeenProfile[];
  pending_approval_count: number;
  total_teen_balance_paise: number;
}

export interface UpdateAllowanceRequest {
  allowance_paise: number;
  cadence: 'weekly' | 'monthly';
}

export interface UpdateLimitsRequest {
  per_txn_limit_paise: number;
  daily_limit_paise: number;
  approval_threshold_paise: number;
  blocked_categories: string[];
}

export interface UpdateFreezeRequest {
  frozen: boolean;
  reason?: string;
}

export interface ApprovalRequestRecord {
  approval_id: string;
  request_event_id: string;
  account_id: string;
  teen_name: string;
  merchant: string;
  category: string;
  amount_paise: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  requested_at: string;
  decided_at: string | null;
}

export interface ApprovalsResponse {
  approvals: ApprovalRequestRecord[];
}

export interface ApprovalDecisionRequest {
  decision: 'approved' | 'rejected';
  note?: string;
}

export interface ExpenseCategorySummary {
  category: string;
  total_paise: number;
  txn_count: number;
  share_pct: number;
}

export interface ExpenseSummaryResponse {
  account_id: string | 'all';
  month: string; // YYYY-MM
  total_debit_paise: number;
  total_credit_paise: number;
  categories: ExpenseCategorySummary[];
  daily_heatmap: Array<{
    date: string;
    day_of_week: number; // 0=Mon..6=Sun
    week_index: number; // 0..4
    amount_paise: number;
    txn_count: number;
  }>;
}

export interface BudgetRecord {
  budget_id: string;
  account_id: string;
  category: string;
  month: string;
  limit_paise: number;
  spent_paise: number;
  utilization_pct: number;
  status: 'on_track' | 'warning' | 'exceeded';
}

export interface BudgetsResponse {
  budgets: BudgetRecord[];
}

export interface CreateBudgetRequest {
  account_id: string;
  category: string;
  limit_paise: number;
  month?: string;
}

export interface GoalRecord {
  goal_id: string;
  account_id: string;
  owner_name: string;
  name: string;
  target_paise: number;
  saved_paise: number;
  target_date: string;
  progress_pct: number;
}

export interface GoalsResponse {
  goals: GoalRecord[];
}

export interface CreateGoalRequest {
  account_id: string;
  name: string;
  target_paise: number;
  target_date: string;
}

export interface ContributeGoalRequest {
  amount_paise: number;
  source_account_id: string;
  idempotency_key: string;
}

// ---------- Business & Insights (Person 4) ----------

export interface BusinessCashflowPoint {
  date: string;
  inflow_paise: number;
  outflow_paise: number;
  net_paise: number;
}

export interface BusinessCashflowResponse {
  account_id: string;
  from: string;
  to: string;
  total_inflow_paise: number;
  total_outflow_paise: number;
  net_cashflow_paise: number;
  series: BusinessCashflowPoint[];
}

export interface BusinessSaleRecord {
  sale_id: string;
  customer_name: string;
  channel: 'UPI' | 'Invoice' | 'POS' | 'Bank Transfer';
  amount_paise: number;
  items_count: number;
  occurred_at: string;
  status: 'settled' | 'pending';
}

export interface BusinessSalesResponse {
  sales: BusinessSaleRecord[];
  total_sales_paise: number;
  settled_paise: number;
  pending_paise: number;
}

export interface InventoryItemRecord {
  sku: string;
  name: string;
  category: string;
  qty_on_hand: number;
  reorder_level: number;
  unit_cost_paise: number;
  stock_value_paise: number;
  monthly_expense_paise: number;
  status: 'healthy' | 'low_stock' | 'critical';
  last_moved_at: string;
}

export interface BusinessInventoryResponse {
  items: InventoryItemRecord[];
  total_stock_value_paise: number;
  total_inventory_expense_paise: number;
  low_stock_count: number;
}

export interface InvoiceRecord {
  invoice_id: string;
  customer_name: string;
  description: string;
  amount_paise: number;
  issued_date: string;
  due_date: string;
  days_overdue: number;
  aging_bucket: 'current' | '1_15_days' | '16_30_days' | '30_plus_days';
  status: 'pending' | 'overdue' | 'paid';
}

export interface BusinessInvoicesResponse {
  invoices: InvoiceRecord[];
  pending_total_paise: number;
  overdue_total_paise: number;
  paid_total_paise: number;
}

export interface InsightRecord {
  insight_id: string;
  account_id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical';
  related_event_ids: string[];
  created_at: string;
}

export interface InsightsResponse {
  insights: InsightRecord[];
}

// ---------- Demo & Connection Status ----------

export interface DemoActionResponse {
  ok: boolean;
  message: string;
  event_seq?: number;
  simulator_running?: boolean;
  failure_armed?: boolean;
}

export type WsConnectionStatus = 'connected' | 'catching_up' | 'disconnected' | 'healed';
