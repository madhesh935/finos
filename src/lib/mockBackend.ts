/**
 * FinNexus OS — Deterministic Local Sandbox Backend Engine (seed=42)
 * Emulates Persons 2 (/core), 3 (/family), and 4 (/business) with strict contract fidelity.
 * Active only when USE_MOCKS=true. Zero external calls; all money is integer paise.
 */

import type {
  AccountRecord,
  AccountType,
  AnomaliesResponse,
  AnomalyRecord,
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
  DemoUserSummary,
  Direction,
  EventPayloadMap,
  EventsResponse,
  EventType,
  ExpenseSummaryResponse,
  FamilyOverviewResponse,
  FinNexusEvent,
  ForecastBandPoint,
  ForecastResponse,
  ForecastScenarioRequest,
  GoalRecord,
  GoalsResponse,
  InsightRecord,
  InsightsResponse,
  InventoryItemRecord,
  InvoiceRecord,
  LoginResponse,
  ReplayResponse,
  SubmitTransactionRequest,
  SubmitTransactionResponse,
  TeenProfile,
  TransactionRecord,
  TransactionsResponse,
  UpdateAllowanceRequest,
  UpdateFreezeRequest,
  UpdateLimitsRequest,
} from '../types/finnexus';

export const DEMO_USERS: DemoUserSummary[] = [
  {
    user_id: 'user_owner',
    display_name: 'Rohan Verma',
    role: 'owner',
    subtitle: 'Parent & Studio Founder · Full unified visibility across 6 accounts',
    account_ids: [
      'acc_personal_01',
      'acc_parent_01',
      'acc_business_01',
      'acc_teen_01',
      'acc_teen_02',
      'acc_teen_03',
    ],
  },
  {
    user_id: 'user_teen_01',
    display_name: 'Aarav Verma',
    role: 'teen',
    subtitle: 'Age 16 · Student & Robotics Club · Own account only (acc_teen_01)',
    account_ids: ['acc_teen_01'],
  },
  {
    user_id: 'user_teen_02',
    display_name: 'Diya Verma',
    role: 'teen',
    subtitle: 'Age 14 · Design & Illustration · Own account only (acc_teen_02)',
    account_ids: ['acc_teen_02'],
  },
  {
    user_id: 'user_teen_03',
    display_name: 'Kabir Verma',
    role: 'teen',
    subtitle: 'Age 13 · Athletics & Music · Own account only (acc_teen_03)',
    account_ids: ['acc_teen_03'],
  },
];

type EventListener = (evt: FinNexusEvent) => void;

interface SimulatorPreset {
  account_id: string;
  counterparty_account_id: string;
  direction: Direction;
  amount_paise: number;
  merchant: string;
  description: string;
}

const SIMULATOR_PRESETS: SimulatorPreset[] = [
  {
    account_id: 'acc_business_01',
    counterparty_account_id: 'ext_world',
    direction: 'credit',
    amount_paise: 1450000,
    merchant: 'Kala Ghoda Design House',
    description: 'Wholesale ceramic lamps batch #48 settlement',
  },
  {
    account_id: 'acc_personal_01',
    counterparty_account_id: 'ext_world',
    direction: 'debit',
    amount_paise: 248000,
    merchant: 'Nature Basket Fresh',
    description: 'Weekly organic groceries and household pantry',
  },
  {
    account_id: 'acc_teen_01',
    counterparty_account_id: 'ext_world',
    direction: 'debit',
    amount_paise: 62000,
    merchant: 'Crossword Bookstores',
    description: 'Linear algebra & Arduino circuit handbook',
  },
  {
    account_id: 'acc_business_01',
    counterparty_account_id: 'ext_world',
    direction: 'debit',
    amount_paise: 890000,
    merchant: 'BlueDart Express Logistics',
    description: 'Pan-India fragile freight dispatch for 14 crates',
  },
  {
    account_id: 'acc_teen_02',
    counterparty_account_id: 'ext_world',
    direction: 'debit',
    amount_paise: 195000,
    merchant: 'Apple Education Store',
    description: 'Procreate brush pack & stylus tips',
  },
  {
    account_id: 'acc_parent_01',
    counterparty_account_id: 'ext_world',
    direction: 'debit',
    amount_paise: 420000,
    merchant: 'BESCOM & Indane Utilities',
    description: 'Monthly residence electricity & piped gas bill',
  },
  {
    account_id: 'acc_business_01',
    counterparty_account_id: 'ext_world',
    direction: 'credit',
    amount_paise: 2280000,
    merchant: 'FabIndia Studio Procurement',
    description: 'Festive collection advance milestone',
  },
  {
    account_id: 'acc_teen_03',
    counterparty_account_id: 'ext_world',
    direction: 'debit',
    amount_paise: 38000,
    merchant: 'Third Wave Coffee',
    description: 'After-practice smoothie & sandwich',
  },
];

function categorize(
  merchant: string,
  description: string,
  direction: Direction,
): { category: string; confidence: number; rule: string } {
  const hay = `${merchant} ${description}`.toLowerCase();
  if (direction === 'credit') {
    if (hay.includes('invoice') || hay.includes('wholesale') || hay.includes('milestone') || hay.includes('studio') || hay.includes('pos')) {
      return { category: 'Business Revenue', confidence: 0.97, rule: 'credit_sales_keyword' };
    }
    if (hay.includes('allowance')) {
      return { category: 'Family Allowance', confidence: 0.99, rule: 'internal_allowance' };
    }
    return { category: 'Salary & Inflows', confidence: 0.94, rule: 'credit_default' };
  }
  if (hay.includes('steam') || hay.includes('playstation') || hay.includes('gaming') || hay.includes('valorant')) {
    return { category: 'Gaming', confidence: 0.98, rule: 'merchant_keyword:gaming' };
  }
  if (hay.includes('crypto') || hay.includes('coin')) {
    return { category: 'Crypto', confidence: 0.99, rule: 'merchant_keyword:crypto' };
  }
  if (hay.includes('book') || hay.includes('school') || hay.includes('academy') || hay.includes('arduino') || hay.includes('tuition')) {
    return { category: 'Education', confidence: 0.96, rule: 'merchant_keyword:education' };
  }
  if (hay.includes('clay') || hay.includes('glaze') || hay.includes('kiln') || hay.includes('craft') || hay.includes('ceramic') || hay.includes('packaging') || hay.includes('bluedart') || hay.includes('logistics')) {
    return { category: 'Inventory & Supplies', confidence: 0.95, rule: 'business_supply_chain' };
  }
  if (hay.includes('cloud') || hay.includes('aws') || hay.includes('saas') || hay.includes('hosting') || hay.includes('zoho')) {
    return { category: 'Cloud & SaaS', confidence: 0.96, rule: 'merchant_keyword:saas' };
  }
  if (hay.includes('grocery') || hay.includes('basket') || hay.includes('zepto') || hay.includes('bigbasket') || hay.includes('fresh')) {
    return { category: 'Groceries', confidence: 0.95, rule: 'merchant_keyword:groceries' };
  }
  if (hay.includes('bescom') || hay.includes('utility') || hay.includes('utilities') || hay.includes('electricity') || hay.includes('airtel')) {
    return { category: 'Utilities', confidence: 0.97, rule: 'merchant_keyword:utilities' };
  }
  if (hay.includes('coffee') || hay.includes('cafe') || hay.includes('zomato') || hay.includes('swiggy') || hay.includes('diner') || hay.includes('smoothie')) {
    return { category: 'Dining', confidence: 0.93, rule: 'merchant_keyword:dining' };
  }
  if (hay.includes('apple') || hay.includes('croma') || hay.includes('headphone') || hay.includes('electronics') || hay.includes('stylus')) {
    return { category: 'Electronics', confidence: 0.92, rule: 'merchant_keyword:electronics' };
  }
  if (hay.includes('uber') || hay.includes('metro') || hay.includes('fuel') || hay.includes('ola')) {
    return { category: 'Transport', confidence: 0.94, rule: 'merchant_keyword:transport' };
  }
  return { category: 'General Retail', confidence: 0.84, rule: 'fallback_classifier' };
}

interface PendingHeldTxn {
  request_event_id: string;
  idempotency_key: string;
  account_id: string;
  counterparty_account_id: string;
  direction: Direction;
  amount_paise: number;
  merchant: string;
  description: string;
  category: string;
  category_confidence: number;
  category_rule: string;
  source: 'sandbox' | 'user';
}

export class MockFinNexusBackend {
  private seq = 1000;
  private eventCounter = 1;
  private seedBalances: Record<string, number> = {};
  private accounts: Record<string, AccountRecord> = {};
  private teens: Record<string, TeenProfile> = {};
  private events: FinNexusEvent[] = [];
  private transactions: TransactionRecord[] = [];
  private anomalies: AnomalyRecord[] = [];
  private insights: InsightRecord[] = [];
  private approvals: ApprovalRequestRecord[] = [];
  private heldTxns: Record<string, PendingHeldTxn> = {};
  private budgets: BudgetRecord[] = [];
  private goals: GoalRecord[] = [];
  private invoices: InvoiceRecord[] = [];
  private inventory: InventoryItemRecord[] = [];
  private sales: BusinessSalesResponse['sales'] = [];
  private idempotencyStore = new Map<string, SubmitTransactionResponse>();
  private listeners = new Set<EventListener>();
  private simulatorTimer: ReturnType<typeof setInterval> | null = null;
  private simulatorIndex = 0;
  private failureArmed = false;

  constructor() {
    this.resetToSeed();
  }

  public subscribe(listener: EventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public isSimulatorRunning(): boolean {
    return this.simulatorTimer !== null;
  }

  public isFailureArmed(): boolean {
    return this.failureArmed;
  }

  private nextId(prefix: string): string {
    this.eventCounter += 1;
    return `${prefix}_${String(this.eventCounter).padStart(4, '0')}`;
  }

  private appendEvent<T extends EventType>(
    params: Omit<FinNexusEvent<T>, 'seq' | 'event_id' | 'currency' | 'occurred_at'> & {
      occurred_at?: string;
      event_id?: string;
    },
    emitLive = true,
  ): FinNexusEvent<T> {
    this.seq += 1;
    const evt: FinNexusEvent<T> = {
      seq: this.seq,
      event_id: params.event_id ?? this.nextId('evt'),
      idempotency_key: params.idempotency_key,
      type: params.type,
      account_id: params.account_id,
      account_type: params.account_type,
      counterparty_account_id: params.counterparty_account_id,
      direction: params.direction,
      amount_paise: params.amount_paise,
      currency: 'INR',
      occurred_at: params.occurred_at ?? new Date().toISOString(),
      source: params.source,
      payload: params.payload as EventPayloadMap[T],
    };
    this.events.push(evt);
    if (emitLive) {
      for (const listener of this.listeners) {
        listener(evt);
      }
    }
    return evt;
  }

  public resetToSeed(): DemoActionResponse {
    if (this.simulatorTimer) {
      clearInterval(this.simulatorTimer);
      this.simulatorTimer = null;
    }
    this.seq = 1000;
    this.eventCounter = 1;
    this.events = [];
    this.transactions = [];
    this.anomalies = [];
    this.insights = [];
    this.approvals = [];
    this.heldTxns = {};
    this.idempotencyStore.clear();
    this.simulatorIndex = 0;
    this.failureArmed = false;

    const now = new Date('2026-12-04T09:00:00Z');
    const isoOffset = (hoursAgo: number) =>
      new Date(now.getTime() - hoursAgo * 3600 * 1000).toISOString();

    // Opening balances (seed=42) BEFORE seeded events so replay verification matches 100%
    this.seedBalances = {
      acc_personal_01: 42500000, // ₹4,25,000.00
      acc_parent_01: 28000000, // ₹2,80,000.00
      acc_business_01: 69500000, // ₹6,95,000.00
      acc_teen_01: 720000, // ₹7,200.00
      acc_teen_02: 560000, // ₹5,600.00
      acc_teen_03: 410000, // ₹4,100.00
    };

    this.accounts = {
      acc_personal_01: {
        account_id: 'acc_personal_01',
        owner_user_id: 'user_owner',
        name: 'Personal Wealth Reserve',
        account_type: 'personal',
        balance_paise: this.seedBalances.acc_personal_01,
        currency: 'INR',
        frozen: false,
        updated_at: isoOffset(1),
      },
      acc_parent_01: {
        account_id: 'acc_parent_01',
        owner_user_id: 'user_owner',
        name: 'Verma Family Treasury',
        account_type: 'family_parent',
        balance_paise: this.seedBalances.acc_parent_01,
        currency: 'INR',
        frozen: false,
        updated_at: isoOffset(1),
      },
      acc_business_01: {
        account_id: 'acc_business_01',
        owner_user_id: 'user_owner',
        name: 'Verma Craft Studio',
        account_type: 'business',
        balance_paise: this.seedBalances.acc_business_01,
        currency: 'INR',
        frozen: false,
        updated_at: isoOffset(1),
      },
      acc_teen_01: {
        account_id: 'acc_teen_01',
        owner_user_id: 'user_teen_01',
        name: 'Aarav Teen Wallet',
        account_type: 'family_teen',
        balance_paise: this.seedBalances.acc_teen_01,
        currency: 'INR',
        frozen: false,
        updated_at: isoOffset(1),
      },
      acc_teen_02: {
        account_id: 'acc_teen_02',
        owner_user_id: 'user_teen_02',
        name: 'Diya Teen Wallet',
        account_type: 'family_teen',
        balance_paise: this.seedBalances.acc_teen_02,
        currency: 'INR',
        frozen: false,
        updated_at: isoOffset(1),
      },
      acc_teen_03: {
        account_id: 'acc_teen_03',
        owner_user_id: 'user_teen_03',
        name: 'Kabir Teen Wallet',
        account_type: 'family_teen',
        balance_paise: this.seedBalances.acc_teen_03,
        currency: 'INR',
        frozen: false,
        updated_at: isoOffset(1),
      },
    };

    this.teens = {
      acc_teen_01: {
        user_id: 'user_teen_01',
        account_id: 'acc_teen_01',
        name: 'Aarav Verma',
        age: 16,
        balance_paise: this.seedBalances.acc_teen_01,
        allowance_paise: 250000, // ₹2,500
        allowance_cadence: 'weekly',
        per_txn_limit_paise: 300000, // ₹3,000 hard cap
        daily_limit_paise: 450000, // ₹4,500 daily
        approval_threshold_paise: 150000, // ₹1,500 needs parent approval
        daily_spent_paise: 45000,
        blocked_categories: ['Gaming', 'Crypto'],
        frozen: false,
        saving_streak_days: 18,
        badges: [
          {
            id: 'badge_streak_14',
            label: '14-Day Budget Streak',
            description: 'Stayed under daily allowance for two consecutive weeks',
            earned: true,
            progress_pct: 100,
          },
          {
            id: 'badge_goal_half',
            label: 'Goal Builder',
            description: 'Reached 50% of Robotics Competition Kit target',
            earned: true,
            progress_pct: 100,
          },
          {
            id: 'badge_zero_reject',
            label: 'Rule Navigator',
            description: '30 days with zero blocked-category attempts',
            earned: false,
            progress_pct: 60,
          },
        ],
      },
      acc_teen_02: {
        user_id: 'user_teen_02',
        account_id: 'acc_teen_02',
        name: 'Diya Verma',
        age: 14,
        balance_paise: this.seedBalances.acc_teen_02,
        allowance_paise: 200000, // ₹2,000
        allowance_cadence: 'weekly',
        per_txn_limit_paise: 250000,
        daily_limit_paise: 350000,
        approval_threshold_paise: 120000,
        daily_spent_paise: 68000,
        blocked_categories: ['Gaming', 'Crypto'],
        frozen: false,
        saving_streak_days: 11,
        badges: [
          {
            id: 'badge_studio_saver',
            label: 'Creative Saver',
            description: 'Saved 35% of allowance toward iPad Stylus goal',
            earned: true,
            progress_pct: 100,
          },
          {
            id: 'badge_streak_14_d',
            label: '14-Day Budget Streak',
            description: '3 more days to unlock two-week streak badge',
            earned: false,
            progress_pct: 79,
          },
        ],
      },
      acc_teen_03: {
        user_id: 'user_teen_03',
        account_id: 'acc_teen_03',
        name: 'Kabir Verma',
        age: 13,
        balance_paise: this.seedBalances.acc_teen_03,
        allowance_paise: 150000, // ₹1,500
        allowance_cadence: 'weekly',
        per_txn_limit_paise: 180000,
        daily_limit_paise: 250000,
        approval_threshold_paise: 100000,
        daily_spent_paise: 32000,
        blocked_categories: ['Gaming', 'Crypto', 'Electronics'],
        frozen: false,
        saving_streak_days: 9,
        badges: [
          {
            id: 'badge_first_goal',
            label: 'First Milestone',
            description: 'Contributed to Football Boots fund 4 weeks running',
            earned: true,
            progress_pct: 100,
          },
        ],
      },
    };

    // Seed Budgets
    this.budgets = [
      {
        budget_id: 'bdg_01',
        account_id: 'acc_parent_01',
        category: 'Groceries',
        month: '2026-12',
        limit_paise: 2800000,
        spent_paise: 1940000,
        utilization_pct: 69,
        status: 'on_track',
      },
      {
        budget_id: 'bdg_02',
        account_id: 'acc_parent_01',
        category: 'Dining',
        month: '2026-12',
        limit_paise: 1200000,
        spent_paise: 1020000,
        utilization_pct: 85,
        status: 'warning',
      },
      {
        budget_id: 'bdg_03',
        account_id: 'acc_parent_01',
        category: 'Education',
        month: '2026-12',
        limit_paise: 2200000,
        spent_paise: 1450000,
        utilization_pct: 66,
        status: 'on_track',
      },
      {
        budget_id: 'bdg_04',
        account_id: 'acc_business_01',
        category: 'Cloud & SaaS',
        month: '2026-12',
        limit_paise: 3000000,
        spent_paise: 3700000,
        utilization_pct: 123,
        status: 'exceeded',
      },
    ];

    // Seed Savings Goals
    this.goals = [
      {
        goal_id: 'goal_01',
        account_id: 'acc_teen_01',
        owner_name: 'Aarav Verma',
        name: 'Robotics Competition Kit',
        target_paise: 1200000, // ₹12,000
        saved_paise: 780000,
        target_date: '2027-02-15',
        progress_pct: 65,
      },
      {
        goal_id: 'goal_02',
        account_id: 'acc_teen_02',
        owner_name: 'Diya Verma',
        name: 'Drawing Tablet & Pen',
        target_paise: 1800000, // ₹18,000
        saved_paise: 1080000,
        target_date: '2027-03-20',
        progress_pct: 60,
      },
      {
        goal_id: 'goal_03',
        account_id: 'acc_teen_03',
        owner_name: 'Kabir Verma',
        name: 'Turf Football Cleats',
        target_paise: 650000, // ₹6,500
        saved_paise: 455000,
        target_date: '2027-01-25',
        progress_pct: 70,
      },
      {
        goal_id: 'goal_04',
        account_id: 'acc_parent_01',
        owner_name: 'Verma Family',
        name: 'Ladakh Summer Expedition',
        target_paise: 25000000, // ₹2,50,000
        saved_paise: 16250000,
        target_date: '2027-05-10',
        progress_pct: 65,
      },
    ];

    // Seed Business Invoices
    this.invoices = [
      {
        invoice_id: 'INV-2026-104',
        customer_name: 'GoodEarth Lifestyle Retail',
        description: 'Handcrafted Terracotta Tableware (180 units)',
        amount_paise: 18500000, // ₹1,85,000
        issued_date: '2026-10-28',
        due_date: '2026-11-18',
        days_overdue: 16,
        aging_bucket: '16_30_days',
        status: 'overdue',
      },
      {
        invoice_id: 'INV-2026-109',
        customer_name: 'Taj Boutique Hotels Supply',
        description: 'Custom Glazed Tea Sets — Goa Resort',
        amount_paise: 14200000, // ₹1,42,000
        issued_date: '2026-11-10',
        due_date: '2026-11-26',
        days_overdue: 8,
        aging_bucket: '1_15_days',
        status: 'overdue',
      },
      {
        invoice_id: 'INV-2026-112',
        customer_name: 'Nicobar Design Studio',
        description: 'Winter Ceramic Diffusers (120 units)',
        amount_paise: 11800000, // ₹1,18,000
        issued_date: '2026-11-22',
        due_date: '2026-12-12',
        days_overdue: 0,
        aging_bucket: 'current',
        status: 'pending',
      },
      {
        invoice_id: 'INV-2026-115',
        customer_name: 'Jaypore Artisan Marketplace',
        description: 'Studio Stoneware Pitcher Run',
        amount_paise: 9600000, // ₹96,000
        issued_date: '2026-11-29',
        due_date: '2026-12-19',
        days_overdue: 0,
        aging_bucket: 'current',
        status: 'pending',
      },
      {
        invoice_id: 'INV-2026-098',
        customer_name: 'FabIndia Craft Guild',
        description: 'Diwali Limited Edition Candle Holders',
        amount_paise: 24500000, // ₹2,45,000
        issued_date: '2026-10-12',
        due_date: '2026-11-02',
        days_overdue: 0,
        aging_bucket: 'current',
        status: 'paid',
      },
    ];

    // Seed Inventory
    this.inventory = [
      {
        sku: 'CLAY-STN-25',
        name: 'Deccan Stoneware Clay (25 kg)',
        category: 'Raw Materials',
        qty_on_hand: 14,
        reorder_level: 20,
        unit_cost_paise: 145000,
        stock_value_paise: 2030000,
        monthly_expense_paise: 5800000,
        status: 'low_stock',
        last_moved_at: isoOffset(14),
      },
      {
        sku: 'GLZ-COB-05',
        name: 'Cobalt Oxide Matte Glaze (5 L)',
        category: 'Finishes',
        qty_on_hand: 6,
        reorder_level: 10,
        unit_cost_paise: 320000,
        stock_value_paise: 1920000,
        monthly_expense_paise: 3840000,
        status: 'critical',
        last_moved_at: isoOffset(9),
      },
      {
        sku: 'KILN-ELM-12',
        name: 'Kanthal Kiln Heating Elements',
        category: 'Equipment',
        qty_on_hand: 18,
        reorder_level: 8,
        unit_cost_paise: 460000,
        stock_value_paise: 8280000,
        monthly_expense_paise: 1840000,
        status: 'healthy',
        last_moved_at: isoOffset(48),
      },
      {
        sku: 'PKG-CRATE-M',
        name: 'Export Honeycombed Gift Boxes',
        category: 'Packaging',
        qty_on_hand: 420,
        reorder_level: 150,
        unit_cost_paise: 18500,
        stock_value_paise: 7770000,
        monthly_expense_paise: 3700000,
        status: 'healthy',
        last_moved_at: isoOffset(6),
      },
      {
        sku: 'TERR-RAW-50',
        name: 'Filtered Terracotta Clay (50 kg)',
        category: 'Raw Materials',
        qty_on_hand: 34,
        reorder_level: 15,
        unit_cost_paise: 190000,
        stock_value_paise: 6460000,
        monthly_expense_paise: 4750000,
        status: 'healthy',
        last_moved_at: isoOffset(22),
      },
    ];

    // Seed Sales
    this.sales = [
      {
        sale_id: 'SAL-8841',
        customer_name: 'FabIndia Craft Guild',
        channel: 'Invoice',
        amount_paise: 24500000,
        items_count: 240,
        occurred_at: isoOffset(72),
        status: 'settled',
      },
      {
        sale_id: 'SAL-8842',
        customer_name: 'Indiranagar Flagship POS',
        channel: 'POS',
        amount_paise: 6850000,
        items_count: 52,
        occurred_at: isoOffset(30),
        status: 'settled',
      },
      {
        sale_id: 'SAL-8843',
        customer_name: 'GoodEarth Lifestyle Retail',
        channel: 'Invoice',
        amount_paise: 18500000,
        items_count: 180,
        occurred_at: isoOffset(24),
        status: 'pending',
      },
      {
        sale_id: 'SAL-8844',
        customer_name: 'Direct Studio UPI Orders',
        channel: 'UPI',
        amount_paise: 4320000,
        items_count: 31,
        occurred_at: isoOffset(8),
        status: 'settled',
      },
      {
        sale_id: 'SAL-8845',
        customer_name: 'Taj Boutique Hotels Supply',
        channel: 'Bank Transfer',
        amount_paise: 14200000,
        items_count: 95,
        occurred_at: isoOffset(4),
        status: 'pending',
      },
    ];

    // Replayable historical transactions seeded via submit_txn flow (silent emitLive=false)
    const seededTxns: Array<{
      account_id: string;
      counterparty_account_id: string;
      direction: Direction;
      amount_paise: number;
      merchant: string;
      description: string;
      hoursAgo: number;
    }> = [
      {
        account_id: 'acc_personal_01',
        counterparty_account_id: 'ext_world',
        direction: 'credit',
        amount_paise: 16500000,
        merchant: 'Verma Craft Studio Draw',
        description: 'Monthly founder salary distribution',
        hoursAgo: 96,
      },
      {
        account_id: 'acc_business_01',
        counterparty_account_id: 'ext_world',
        direction: 'credit',
        amount_paise: 24500000,
        merchant: 'FabIndia Craft Guild',
        description: 'Invoice INV-2026-098 settlement',
        hoursAgo: 72,
      },
      {
        account_id: 'acc_parent_01',
        counterparty_account_id: 'acc_personal_01',
        direction: 'credit',
        amount_paise: 6500000,
        merchant: 'Family Treasury Top-up',
        description: 'Monthly household transfer from personal account',
        hoursAgo: 68,
      },
      {
        account_id: 'acc_business_01',
        counterparty_account_id: 'ext_world',
        direction: 'debit',
        amount_paise: 9450000,
        merchant: 'Deccan Ceramics & Kiln Co',
        description: 'Stoneware clay + cobalt matte glaze restock',
        hoursAgo: 54,
      },
      {
        account_id: 'acc_parent_01',
        counterparty_account_id: 'ext_world',
        direction: 'debit',
        amount_paise: 1450000,
        merchant: 'National Public School',
        description: 'Term laboratory & robotics club fees',
        hoursAgo: 46,
      },
      {
        account_id: 'acc_business_01',
        counterparty_account_id: 'ext_world',
        direction: 'debit',
        amount_paise: 1850000,
        merchant: 'CloudStack Hosting',
        description: 'Production storefront & ERP hosting renewal',
        hoursAgo: 38,
      },
      {
        account_id: 'acc_business_01',
        counterparty_account_id: 'ext_world',
        direction: 'debit',
        amount_paise: 1850000,
        merchant: 'CloudStack Hosting',
        description: 'Duplicate charge — ERP hosting renewal',
        hoursAgo: 37.9,
      },
      {
        account_id: 'acc_parent_01',
        counterparty_account_id: 'ext_world',
        direction: 'debit',
        amount_paise: 1140000,
        merchant: 'BigBasket Daily',
        description: 'Household groceries & fresh produce',
        hoursAgo: 26,
      },
      {
        account_id: 'acc_business_01',
        counterparty_account_id: 'ext_world',
        direction: 'credit',
        amount_paise: 6850000,
        merchant: 'Indiranagar Flagship POS',
        description: 'Weekend gallery retail sales batch',
        hoursAgo: 22,
      },
      {
        account_id: 'acc_teen_01',
        counterparty_account_id: 'ext_world',
        direction: 'debit',
        amount_paise: 45000,
        merchant: 'Crossword Bookstores',
        description: 'Physics Olympiad & circuit design workbook',
        hoursAgo: 15,
      },
      {
        account_id: 'acc_teen_02',
        counterparty_account_id: 'ext_world',
        direction: 'debit',
        amount_paise: 68000,
        merchant: 'Hindustan Art Emporium',
        description: 'Watercolour paper pad & fine-liner ink pens',
        hoursAgo: 11,
      },
      {
        account_id: 'acc_teen_03',
        counterparty_account_id: 'ext_world',
        direction: 'debit',
        amount_paise: 32000,
        merchant: 'Decathlon Sports',
        description: 'Shin guards & training cones',
        hoursAgo: 7,
      },
      {
        account_id: 'acc_personal_01',
        counterparty_account_id: 'ext_world',
        direction: 'debit',
        amount_paise: 680000,
        merchant: 'Third Wave Roasters & Diner',
        description: 'Family Sunday brunch & coffee beans',
        hoursAgo: 5,
      },
      {
        account_id: 'acc_business_01',
        counterparty_account_id: 'ext_world',
        direction: 'credit',
        amount_paise: 4320000,
        merchant: 'Direct Studio UPI Orders',
        description: 'Online storefront settlement batch #19',
        hoursAgo: 3,
      },
    ];

    let duplicateRefId = '';
    let duplicateMatchedId = '';

    for (let i = 0; i < seededTxns.length; i++) {
      const t = seededTxns[i];
      const occurredAt = isoOffset(t.hoursAgo);
      const res = this.executeTxnInternal(
        {
          idempotency_key: `seed_txn_${i + 1}`,
          account_id: t.account_id,
          counterparty_account_id: t.counterparty_account_id,
          direction: t.direction,
          amount_paise: t.amount_paise,
          merchant: t.merchant,
          description: t.description,
        },
        'sandbox',
        occurredAt,
        false,
      );
      if (i === 5) duplicateMatchedId = res.createdEventId ?? res.request_event_id;
      if (i === 6) duplicateRefId = res.createdEventId ?? res.request_event_id;
    }

    // Seed 1 held teen approval request so parent immediately sees a rich approval queue!
    this.executeTxnInternal(
      {
        idempotency_key: 'seed_teen_hold_01',
        account_id: 'acc_teen_01',
        counterparty_account_id: 'ext_world',
        direction: 'debit',
        amount_paise: 245000, // ₹2,450 (> ₹1,500 threshold, <= ₹3,000 hard cap) -> needs_approval
        merchant: 'Robu.in Electronics',
        description: 'Raspberry Pi 5 sensor bundle for school robotics finals',
      },
      'user',
      isoOffset(1.4),
      false,
    );

    this.executeTxnInternal(
      {
        idempotency_key: 'seed_teen_hold_02',
        account_id: 'acc_teen_02',
        counterparty_account_id: 'ext_world',
        direction: 'debit',
        amount_paise: 165000, // ₹1,650 (> ₹1,200 threshold) -> needs_approval
        merchant: 'Croma Digital Studio',
        description: 'USB-C drawing display stand & travel sleeve',
      },
      'user',
      isoOffset(0.8),
      false,
    );

    // Seed Anomaly linked to the CloudStack Hosting near-duplicate
    const anomEvt = this.appendEvent(
      {
        idempotency_key: 'seed_anom_01',
        type: 'anomaly.flagged',
        account_id: 'acc_business_01',
        account_type: 'business',
        counterparty_account_id: 'ext_world',
        direction: 'debit',
        amount_paise: 1850000,
        source: 'sandbox',
        occurred_at: isoOffset(37.8),
        payload: {
          event_ref: duplicateRefId,
          kind: 'near_duplicate',
          score: 0.96,
          matched_event_id: duplicateMatchedId,
          merchant: 'CloudStack Hosting',
          reason: 'Identical ₹18,500.00 debit to CloudStack Hosting within 6 minutes',
        },
      },
      false,
    );

    this.anomalies.unshift({
      anomaly_id: 'anom_seed_01',
      event_ref: duplicateRefId,
      matched_event_id: duplicateMatchedId,
      account_id: 'acc_business_01',
      merchant: 'CloudStack Hosting',
      amount_paise: 1850000,
      kind: 'near_duplicate',
      score: 0.96,
      reason: 'Identical ₹18,500.00 debit to CloudStack Hosting within 6 minutes',
      detected_at: anomEvt.occurred_at,
      seq: anomEvt.seq,
    });

    // Seed Personalized Insights
    const seedInsights: Array<Omit<InsightRecord, 'insight_id'>> = [
      {
        account_id: 'acc_business_01',
        title: 'Overdue receivables risk a cash dip in 19 days',
        message:
          'INV-2026-104 (₹1,85,000, 16 days overdue) and INV-2026-109 (₹1,42,000, 8 days overdue) represent 38% of monthly operating runway. Settling GoodEarth eliminates the p10 cash shortage.',
        severity: 'critical',
        related_event_ids: [duplicateRefId],
        created_at: isoOffset(2.5),
      },
      {
        account_id: 'acc_business_01',
        title: 'Near-duplicate SaaS billing detected on CloudStack Hosting',
        message:
          'Two identical ₹18,500.00 debits posted 6 minutes apart pushed Cloud & SaaS to 123% of December budget. Review and request merchant reversal.',
        severity: 'warning',
        related_event_ids: [duplicateRefId, duplicateMatchedId],
        created_at: isoOffset(3.2),
      },
      {
        account_id: 'acc_parent_01',
        title: 'Teen savings rate hit 34% across all three wallets',
        message:
          'Aarav is on an 18-day budget streak and all three teen goals are past 60% completion with two purchase approvals awaiting review.',
        severity: 'info',
        related_event_ids: [],
        created_at: isoOffset(1.1),
      },
    ];

    seedInsights.forEach((ins, idx) => {
      const id = `ins_seed_0${idx + 1}`;
      this.insights.push({ insight_id: id, ...ins });
      this.appendEvent(
        {
          idempotency_key: `seed_insight_${idx + 1}`,
          type: 'insight.created',
          account_id: ins.account_id,
          account_type: this.accounts[ins.account_id]?.account_type ?? 'business',
          counterparty_account_id: null,
          direction: null,
          amount_paise: null,
          source: 'sandbox',
          occurred_at: ins.created_at,
          payload: {
            insight_id: id,
            title: ins.title,
            message: ins.message,
            severity: ins.severity,
            related_event_ids: ins.related_event_ids,
          },
        },
        false,
      );
    });

    this.syncTeenBalancesFromAccounts();

    return {
      ok: true,
      message: 'Sandbox ledger reset to deterministic seed=42',
      event_seq: this.seq,
      simulator_running: false,
      failure_armed: false,
    };
  }

  private syncTeenBalancesFromAccounts(): void {
    for (const teenId of Object.keys(this.teens)) {
      const acc = this.accounts[teenId];
      if (acc) {
        this.teens[teenId].balance_paise = acc.balance_paise;
        this.teens[teenId].frozen = acc.frozen;
      }
    }
  }

  private checkSpend(
    accountId: string,
    amountPaise: number,
    category: string,
    direction: Direction,
  ): { decision: 'allow' | 'needs_approval' | 'reject'; reason: string } {
    const account = this.accounts[accountId];
    if (!account) {
      return { decision: 'reject', reason: 'Account not found in ledger' };
    }
    if (direction === 'credit') {
      return { decision: 'allow', reason: 'Incoming credit allowed' };
    }
    if (account.frozen) {
      return { decision: 'reject', reason: 'Account is currently frozen by parent' };
    }
    if (amountPaise > account.balance_paise) {
      return { decision: 'reject', reason: 'Insufficient available balance' };
    }

    const teen = this.teens[accountId];
    if (teen) {
      if (teen.blocked_categories.includes(category)) {
        return {
          decision: 'reject',
          reason: `Category "${category}" is blocked by family spend rules`,
        };
      }
      if (amountPaise > teen.per_txn_limit_paise) {
        return {
          decision: 'reject',
          reason: 'Exceeds hard per-transaction limit',
        };
      }
      if (teen.daily_spent_paise + amountPaise > teen.daily_limit_paise) {
        return {
          decision: 'needs_approval',
          reason: 'Would exceed daily teen spend limit',
        };
      }
      if (amountPaise > teen.approval_threshold_paise) {
        return {
          decision: 'needs_approval',
          reason: 'Exceeds parent approval threshold for single purchase',
        };
      }
    }

    return { decision: 'allow', reason: 'Within configured spend policy' };
  }

  private executeTxnInternal(
    req: SubmitTransactionRequest,
    source: 'sandbox' | 'user',
    occurredAt?: string,
    emitLive = true,
  ): SubmitTransactionResponse & { createdEventId?: string } {
    const existing = this.idempotencyStore.get(req.idempotency_key);
    if (existing) {
      return { ...existing, idempotent_replay: true };
    }

    const account = this.accounts[req.account_id];
    const accountType: AccountType = account?.account_type ?? 'personal';
    const counterparty = req.counterparty_account_id ?? 'ext_world';
    const ts = occurredAt ?? new Date().toISOString();

    // Step 1: Always record txn.requested first (resilient write-ahead log)
    const reqEvt = this.appendEvent(
      {
        idempotency_key: req.idempotency_key,
        type: 'txn.requested',
        account_id: req.account_id,
        account_type: accountType,
        counterparty_account_id: counterparty,
        direction: req.direction,
        amount_paise: req.amount_paise,
        source,
        occurred_at: ts,
        payload: {
          merchant: req.merchant,
          description: req.description,
        },
      },
      emitLive,
    );

    // Step 2: Categorize (Person 4)
    const cat = categorize(req.merchant, req.description, req.direction);
    this.appendEvent(
      {
        idempotency_key: `${req.idempotency_key}:cat`,
        type: 'txn.categorized',
        account_id: req.account_id,
        account_type: accountType,
        counterparty_account_id: null,
        direction: null,
        amount_paise: null,
        source,
        occurred_at: ts,
        payload: {
          request_event_id: reqEvt.event_id,
          category: cat.category,
          confidence: cat.confidence,
          rule: cat.rule,
        },
      },
      emitLive,
    );

    // Simulated mid-flight payment failure injection (Resilience Theater)
    if (emitLive && this.failureArmed) {
      this.failureArmed = false;
      const failReason = 'Simulated ledger write fault mid-commit (injected failure)';
      const failEvt = this.appendEvent(
        {
          idempotency_key: `${req.idempotency_key}:fail`,
          type: 'txn.failed',
          account_id: req.account_id,
          account_type: accountType,
          counterparty_account_id: counterparty,
          direction: req.direction,
          amount_paise: req.amount_paise,
          source,
          occurred_at: ts,
          payload: {
            request_event_id: reqEvt.event_id,
            merchant: req.merchant,
            category: cat.category,
            reason: failReason,
          },
        },
        emitLive,
      );

      this.transactions.unshift({
        request_event_id: reqEvt.event_id,
        event_id: failEvt.event_id,
        seq: failEvt.seq,
        idempotency_key: req.idempotency_key,
        account_id: req.account_id,
        account_type: accountType,
        counterparty_account_id: counterparty,
        direction: req.direction,
        amount_paise: req.amount_paise,
        currency: 'INR',
        merchant: req.merchant,
        description: req.description,
        category: cat.category,
        category_confidence: cat.confidence,
        category_rule: cat.rule,
        status: 'failed',
        failure_reason: failReason,
        approval_id: null,
        occurred_at: ts,
        source,
      });

      const response: SubmitTransactionResponse = {
        status: 'failed',
        request_event_id: reqEvt.event_id,
        reason: failReason,
        idempotent_replay: false,
      };
      this.idempotencyStore.set(req.idempotency_key, response);
      return response;
    }

    // Step 3: Family spend policy check (Person 3)
    const spendCheck = this.checkSpend(
      req.account_id,
      req.amount_paise,
      cat.category,
      req.direction,
    );

    if (spendCheck.decision === 'reject') {
      const failEvt = this.appendEvent(
        {
          idempotency_key: `${req.idempotency_key}:reject`,
          type: 'txn.failed',
          account_id: req.account_id,
          account_type: accountType,
          counterparty_account_id: counterparty,
          direction: req.direction,
          amount_paise: req.amount_paise,
          source,
          occurred_at: ts,
          payload: {
            request_event_id: reqEvt.event_id,
            merchant: req.merchant,
            category: cat.category,
            reason: spendCheck.reason,
          },
        },
        emitLive,
      );

      this.transactions.unshift({
        request_event_id: reqEvt.event_id,
        event_id: failEvt.event_id,
        seq: failEvt.seq,
        idempotency_key: req.idempotency_key,
        account_id: req.account_id,
        account_type: accountType,
        counterparty_account_id: counterparty,
        direction: req.direction,
        amount_paise: req.amount_paise,
        currency: 'INR',
        merchant: req.merchant,
        description: req.description,
        category: cat.category,
        category_confidence: cat.confidence,
        category_rule: cat.rule,
        status: 'failed',
        failure_reason: spendCheck.reason,
        approval_id: null,
        occurred_at: ts,
        source,
      });

      const response: SubmitTransactionResponse = {
        status: 'failed',
        request_event_id: reqEvt.event_id,
        reason: spendCheck.reason,
        idempotent_replay: false,
      };
      this.idempotencyStore.set(req.idempotency_key, response);
      return response;
    }

    if (spendCheck.decision === 'needs_approval') {
      const approvalId = this.nextId('apr');
      const teenName = this.teens[req.account_id]?.name ?? req.account_id;
      const aprEvt = this.appendEvent(
        {
          idempotency_key: `${req.idempotency_key}:apr`,
          type: 'approval.requested',
          account_id: req.account_id,
          account_type: accountType,
          counterparty_account_id: null,
          direction: null,
          amount_paise: null,
          source,
          occurred_at: ts,
          payload: {
            approval_id: approvalId,
            request_event_id: reqEvt.event_id,
            reason: spendCheck.reason,
            merchant: req.merchant,
            category: cat.category,
          },
        },
        emitLive,
      );

      this.heldTxns[reqEvt.event_id] = {
        request_event_id: reqEvt.event_id,
        idempotency_key: req.idempotency_key,
        account_id: req.account_id,
        counterparty_account_id: counterparty,
        direction: req.direction,
        amount_paise: req.amount_paise,
        merchant: req.merchant,
        description: req.description,
        category: cat.category,
        category_confidence: cat.confidence,
        category_rule: cat.rule,
        source,
      };

      this.approvals.unshift({
        approval_id: approvalId,
        request_event_id: reqEvt.event_id,
        account_id: req.account_id,
        teen_name: teenName,
        merchant: req.merchant,
        category: cat.category,
        amount_paise: req.amount_paise,
        reason: spendCheck.reason,
        status: 'pending',
        requested_at: ts,
        decided_at: null,
      });

      this.transactions.unshift({
        request_event_id: reqEvt.event_id,
        event_id: aprEvt.event_id,
        seq: aprEvt.seq,
        idempotency_key: req.idempotency_key,
        account_id: req.account_id,
        account_type: accountType,
        counterparty_account_id: counterparty,
        direction: req.direction,
        amount_paise: req.amount_paise,
        currency: 'INR',
        merchant: req.merchant,
        description: req.description,
        category: cat.category,
        category_confidence: cat.confidence,
        category_rule: cat.rule,
        status: 'held',
        failure_reason: spendCheck.reason,
        approval_id: approvalId,
        occurred_at: ts,
        source,
      });

      const response: SubmitTransactionResponse = {
        status: 'held',
        request_event_id: reqEvt.event_id,
        approval_id: approvalId,
        reason: spendCheck.reason,
        idempotent_replay: false,
      };
      this.idempotencyStore.set(req.idempotency_key, response);
      return response;
    }

    // Step 4: Post to ledger & emit txn.created
    const createdEvt = this.postToLedger({
      request_event_id: reqEvt.event_id,
      idempotency_key: req.idempotency_key,
      account_id: req.account_id,
      counterparty_account_id: counterparty,
      direction: req.direction,
      amount_paise: req.amount_paise,
      merchant: req.merchant,
      description: req.description,
      category: cat.category,
      category_confidence: cat.confidence,
      category_rule: cat.rule,
      source,
      occurredAt: ts,
      emitLive,
    });

    const response: SubmitTransactionResponse & { createdEventId?: string } = {
      status: 'posted',
      request_event_id: reqEvt.event_id,
      idempotent_replay: false,
      createdEventId: createdEvt.event_id,
    };
    this.idempotencyStore.set(req.idempotency_key, {
      status: 'posted',
      request_event_id: reqEvt.event_id,
      idempotent_replay: false,
    });
    return response;
  }

  private postToLedger(params: {
    request_event_id: string;
    idempotency_key: string;
    account_id: string;
    counterparty_account_id: string;
    direction: Direction;
    amount_paise: number;
    merchant: string;
    description: string;
    category: string;
    category_confidence: number;
    category_rule: string;
    source: 'sandbox' | 'user';
    occurredAt: string;
    emitLive: boolean;
  }): FinNexusEvent<'txn.created'> {
    const account = this.accounts[params.account_id];
    const delta = params.direction === 'credit' ? params.amount_paise : -params.amount_paise;
    if (account) {
      account.balance_paise += delta;
      account.updated_at = params.occurredAt;
    }

    if (params.direction === 'debit' && this.teens[params.account_id]) {
      this.teens[params.account_id].daily_spent_paise += params.amount_paise;
    }

    this.syncTeenBalancesFromAccounts();

    // Update matching budget if debit
    if (params.direction === 'debit') {
      const matchingBudget = this.budgets.find(
        (b) =>
          b.category.toLowerCase() === params.category.toLowerCase() &&
          (b.account_id === params.account_id ||
            (b.account_id === 'acc_parent_01' && params.account_id.startsWith('acc_teen_'))),
      );
      if (matchingBudget) {
        matchingBudget.spent_paise += params.amount_paise;
        matchingBudget.utilization_pct = Math.round(
          (matchingBudget.spent_paise / Math.max(1, matchingBudget.limit_paise)) * 100,
        );
        matchingBudget.status =
          matchingBudget.utilization_pct > 100
            ? 'exceeded'
            : matchingBudget.utilization_pct >= 80
              ? 'warning'
              : 'on_track';
      }
    }

    const createdEvt = this.appendEvent(
      {
        idempotency_key: `${params.idempotency_key}:created`,
        type: 'txn.created',
        account_id: params.account_id,
        account_type: account?.account_type ?? 'personal',
        counterparty_account_id: params.counterparty_account_id,
        direction: params.direction,
        amount_paise: params.amount_paise,
        source: params.source,
        occurred_at: params.occurredAt,
        payload: {
          request_event_id: params.request_event_id,
          merchant: params.merchant,
          category: params.category,
          description: params.description,
        },
      },
      params.emitLive,
    );

    // Replace held record if resuming, else prepend
    const existingIdx = this.transactions.findIndex(
      (t) => t.request_event_id === params.request_event_id,
    );
    const record: TransactionRecord = {
      request_event_id: params.request_event_id,
      event_id: createdEvt.event_id,
      seq: createdEvt.seq,
      idempotency_key: params.idempotency_key,
      account_id: params.account_id,
      account_type: account?.account_type ?? 'personal',
      counterparty_account_id: params.counterparty_account_id,
      direction: params.direction,
      amount_paise: params.amount_paise,
      currency: 'INR',
      merchant: params.merchant,
      description: params.description,
      category: params.category,
      category_confidence: params.category_confidence,
      category_rule: params.category_rule,
      status: 'posted',
      failure_reason: null,
      approval_id: existingIdx >= 0 ? this.transactions[existingIdx].approval_id : null,
      occurred_at: params.occurredAt,
      source: params.source,
    };

    if (existingIdx >= 0) {
      this.transactions[existingIdx] = record;
    } else {
      this.transactions.unshift(record);
    }

    return createdEvt;
  }

  // ---------- Public API Mirrors ----------

  public login(userId: DemoUserId): LoginResponse {
    const user = DEMO_USERS.find((u) => u.user_id === userId) ?? DEMO_USERS[0];
    return {
      token: `sandbox-token-${user.user_id}`,
      user_id: user.user_id,
      display_name: user.display_name,
      role: user.role,
      account_ids: [...user.account_ids],
    };
  }

  public getAccounts(userId: DemoUserId) {
    const user = DEMO_USERS.find((u) => u.user_id === userId) ?? DEMO_USERS[0];
    const accounts = user.account_ids
      .map((id) => this.accounts[id])
      .filter((a): a is AccountRecord => Boolean(a))
      .map((a) => ({ ...a }));
    const total = accounts.reduce((sum, a) => sum + a.balance_paise, 0);
    return {
      accounts,
      total_balance_paise: total,
      as_of_seq: this.seq,
    };
  }

  public getTransactions(userId: DemoUserId, accountId?: string): TransactionsResponse {
    const user = DEMO_USERS.find((u) => u.user_id === userId) ?? DEMO_USERS[0];
    const allowed = new Set(user.account_ids);
    const filtered = this.transactions.filter((t) => {
      if (!allowed.has(t.account_id)) return false;
      if (accountId && accountId !== 'all' && t.account_id !== accountId) return false;
      return true;
    });
    return {
      transactions: filtered.map((t) => ({ ...t })),
      as_of_seq: this.seq,
    };
  }

  public submitTransaction(req: SubmitTransactionRequest): SubmitTransactionResponse {
    return this.executeTxnInternal(req, 'user', new Date().toISOString(), true);
  }

  public getEvents(afterSeq = 0): EventsResponse {
    return {
      events: this.events.filter((e) => e.seq > afterSeq).map((e) => ({ ...e })),
      last_seq: this.seq,
    };
  }

  public getAnomalies(accountId?: string): AnomaliesResponse {
    const list =
      accountId && accountId !== 'all'
        ? this.anomalies.filter((a) => a.account_id === accountId)
        : this.anomalies;
    return {
      anomalies: list.map((a) => ({ ...a })),
      as_of_seq: this.seq,
    };
  }

  public getInsights(accountId?: string): InsightsResponse {
    const list =
      accountId && accountId !== 'all'
        ? this.insights.filter((i) => i.account_id === accountId)
        : this.insights;
    return {
      insights: list.map((i) => ({ ...i })),
    };
  }

  public getExpenseSummary(accountId?: string, month = '2026-12'): ExpenseSummaryResponse {
    const posted = this.transactions.filter(
      (t) =>
        t.status === 'posted' &&
        (!accountId || accountId === 'all' || t.account_id === accountId),
    );

    const catMap = new Map<string, { total_paise: number; txn_count: number }>();
    let totalDebit = 0;
    let totalCredit = 0;

    for (const t of posted) {
      if (t.direction === 'credit') {
        totalCredit += t.amount_paise;
      } else {
        totalDebit += t.amount_paise;
        const curr = catMap.get(t.category) ?? { total_paise: 0, txn_count: 0 };
        curr.total_paise += t.amount_paise;
        curr.txn_count += 1;
        catMap.set(t.category, curr);
      }
    }

    const categories = Array.from(catMap.entries())
      .map(([category, v]) => ({
        category,
        total_paise: v.total_paise,
        txn_count: v.txn_count,
        share_pct: totalDebit > 0 ? Math.round((v.total_paise / totalDebit) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.total_paise - a.total_paise);

    // Deterministic 5-week x 7-day heatmap grounded in ledger totals
    const heatmapBasePattern = [
      220, 480, 310, 620, 890, 540, 290,
      180, 410, 740, 360, 950, 680, 310,
      260, 520, 450, 810, 1120, 490, 240,
      340, 640, 510, 780, 1340, 620, 390,
      290, 470, 880, 1150, 610, 420, 210,
    ];
    const scaleFactor = Math.max(1, Math.round(totalDebit / 18_000_000));
    const daily_heatmap = heatmapBasePattern.map((base, idx) => {
      const day = idx + 1;
      const dateStr = `2026-11-${String(((day - 1) % 30) + 1).padStart(2, '0')}`;
      return {
        date: day > 30 ? `2026-12-0${day - 30}` : dateStr,
        day_of_week: idx % 7,
        week_index: Math.floor(idx / 7),
        amount_paise: base * 1000 * scaleFactor,
        txn_count: Math.max(1, Math.round(base / 180)),
      };
    });

    return {
      account_id: accountId ?? 'all',
      month,
      total_debit_paise: totalDebit,
      total_credit_paise: totalCredit,
      categories,
      daily_heatmap,
    };
  }

  public getFamilyOverview(): FamilyOverviewResponse {
    this.syncTeenBalancesFromAccounts();
    const teens = Object.values(this.teens).map((t) => ({
      ...t,
      blocked_categories: [...t.blocked_categories],
      badges: t.badges.map((b) => ({ ...b })),
    }));
    const pendingCount = this.approvals.filter((a) => a.status === 'pending').length;
    const totalTeenBalance = teens.reduce((s, t) => s + t.balance_paise, 0);
    return {
      parent_account: { ...this.accounts.acc_parent_01 },
      teens,
      pending_approval_count: pendingCount,
      total_teen_balance_paise: totalTeenBalance,
    };
  }

  public updateTeenAllowance(accountId: string, req: UpdateAllowanceRequest): TeenProfile {
    const teen = this.teens[accountId];
    if (!teen) throw new Error(`Teen account ${accountId} not found`);
    teen.allowance_paise = req.allowance_paise;
    teen.allowance_cadence = req.cadence;
    this.appendEvent({
      idempotency_key: `allow_${accountId}_${Date.now()}`,
      type: 'allowance.updated',
      account_id: accountId,
      account_type: 'family_teen',
      counterparty_account_id: null,
      direction: null,
      amount_paise: null,
      source: 'user',
      payload: {
        allowance_paise: req.allowance_paise,
        cadence: req.cadence,
      },
    });
    return { ...teen };
  }

  public updateTeenLimits(accountId: string, req: UpdateLimitsRequest): TeenProfile {
    const teen = this.teens[accountId];
    if (!teen) throw new Error(`Teen account ${accountId} not found`);
    teen.per_txn_limit_paise = req.per_txn_limit_paise;
    teen.daily_limit_paise = req.daily_limit_paise;
    teen.approval_threshold_paise = req.approval_threshold_paise;
    teen.blocked_categories = [...req.blocked_categories];
    this.appendEvent({
      idempotency_key: `limit_${accountId}_${Date.now()}`,
      type: 'limit.updated',
      account_id: accountId,
      account_type: 'family_teen',
      counterparty_account_id: null,
      direction: null,
      amount_paise: null,
      source: 'user',
      payload: {
        per_txn_limit_paise: req.per_txn_limit_paise,
        daily_limit_paise: req.daily_limit_paise,
        approval_threshold_paise: req.approval_threshold_paise,
        blocked_categories: [...req.blocked_categories],
      },
    });
    return { ...teen };
  }

  public updateTeenFreeze(accountId: string, req: UpdateFreezeRequest): TeenProfile {
    const teen = this.teens[accountId];
    const acc = this.accounts[accountId];
    if (!teen || !acc) throw new Error(`Teen account ${accountId} not found`);
    teen.frozen = req.frozen;
    acc.frozen = req.frozen;
    acc.updated_at = new Date().toISOString();
    this.appendEvent({
      idempotency_key: `freeze_${accountId}_${Date.now()}`,
      type: 'account.freeze_changed',
      account_id: accountId,
      account_type: 'family_teen',
      counterparty_account_id: null,
      direction: null,
      amount_paise: null,
      source: 'user',
      payload: {
        frozen: req.frozen,
        reason: req.reason,
      },
    });
    return { ...teen };
  }

  public getApprovals(status?: string): ApprovalsResponse {
    const list =
      status && status !== 'all'
        ? this.approvals.filter((a) => a.status === status)
        : this.approvals;
    return { approvals: list.map((a) => ({ ...a })) };
  }

  public decideApproval(
    approvalId: string,
    req: ApprovalDecisionRequest,
  ): { approval: ApprovalRequestRecord; txn_result: SubmitTransactionResponse } {
    const apr = this.approvals.find((a) => a.approval_id === approvalId);
    if (!apr) throw new Error(`Approval ${approvalId} not found`);
    if (apr.status !== 'pending') {
      return {
        approval: { ...apr },
        txn_result: {
          status: apr.status === 'approved' ? 'posted' : 'failed',
          request_event_id: apr.request_event_id,
        },
      };
    }

    const nowIso = new Date().toISOString();
    apr.status = req.decision;
    apr.decided_at = nowIso;

    this.appendEvent({
      idempotency_key: `apr_dec_${approvalId}`,
      type: 'approval.decided',
      account_id: apr.account_id,
      account_type: 'family_teen',
      counterparty_account_id: null,
      direction: null,
      amount_paise: null,
      source: 'user',
      occurred_at: nowIso,
      payload: {
        approval_id: apr.approval_id,
        request_event_id: apr.request_event_id,
        decision: req.decision,
        reason: req.note,
      },
    });

    const held = this.heldTxns[apr.request_event_id];
    delete this.heldTxns[apr.request_event_id];

    if (req.decision === 'approved' && held) {
      this.postToLedger({
        ...held,
        occurredAt: nowIso,
        emitLive: true,
      });
      return {
        approval: { ...apr },
        txn_result: {
          status: 'posted',
          request_event_id: apr.request_event_id,
          approval_id: apr.approval_id,
        },
      };
    }

    // Rejected -> emit txn.failed
    const reason = req.note || 'Rejected by parent in approval queue';
    const failEvt = this.appendEvent({
      idempotency_key: `apr_rej_${approvalId}`,
      type: 'txn.failed',
      account_id: apr.account_id,
      account_type: 'family_teen',
      counterparty_account_id: 'ext_world',
      direction: 'debit',
      amount_paise: apr.amount_paise,
      source: 'user',
      occurred_at: nowIso,
      payload: {
        request_event_id: apr.request_event_id,
        merchant: apr.merchant,
        category: apr.category,
        reason,
      },
    });

    const txIdx = this.transactions.findIndex(
      (t) => t.request_event_id === apr.request_event_id,
    );
    if (txIdx >= 0) {
      this.transactions[txIdx] = {
        ...this.transactions[txIdx],
        event_id: failEvt.event_id,
        seq: failEvt.seq,
        status: 'failed',
        failure_reason: reason,
        occurred_at: nowIso,
      };
    }

    return {
      approval: { ...apr },
      txn_result: {
        status: 'failed',
        request_event_id: apr.request_event_id,
        approval_id: apr.approval_id,
        reason,
      },
    };
  }

  public getBudgets(): BudgetsResponse {
    return { budgets: this.budgets.map((b) => ({ ...b })) };
  }

  public createBudget(req: CreateBudgetRequest): BudgetRecord {
    const budget: BudgetRecord = {
      budget_id: this.nextId('bdg'),
      account_id: req.account_id,
      category: req.category,
      month: req.month ?? '2026-12',
      limit_paise: req.limit_paise,
      spent_paise: 0,
      utilization_pct: 0,
      status: 'on_track',
    };
    this.budgets.unshift(budget);
    this.appendEvent({
      idempotency_key: `bdg_${budget.budget_id}`,
      type: 'budget.updated',
      account_id: budget.account_id,
      account_type: this.accounts[budget.account_id]?.account_type ?? 'family_parent',
      counterparty_account_id: null,
      direction: null,
      amount_paise: null,
      source: 'user',
      payload: {
        budget_id: budget.budget_id,
        category: budget.category,
        limit: budget.limit_paise,
        spent: budget.spent_paise,
      },
    });
    return { ...budget };
  }

  public getGoals(userId: DemoUserId): GoalsResponse {
    const user = DEMO_USERS.find((u) => u.user_id === userId) ?? DEMO_USERS[0];
    const allowed = new Set(user.account_ids);
    return {
      goals: this.goals.filter((g) => allowed.has(g.account_id)).map((g) => ({ ...g })),
    };
  }

  public createGoal(req: CreateGoalRequest): GoalRecord {
    const acc = this.accounts[req.account_id];
    const ownerName = this.teens[req.account_id]?.name ?? acc?.name ?? 'Verma Family';
    const goal: GoalRecord = {
      goal_id: this.nextId('goal'),
      account_id: req.account_id,
      owner_name: ownerName,
      name: req.name,
      target_paise: req.target_paise,
      saved_paise: 0,
      target_date: req.target_date,
      progress_pct: 0,
    };
    this.goals.unshift(goal);
    this.appendEvent({
      idempotency_key: `goal_${goal.goal_id}`,
      type: 'goal.updated',
      account_id: goal.account_id,
      account_type: acc?.account_type ?? 'family_teen',
      counterparty_account_id: null,
      direction: null,
      amount_paise: null,
      source: 'user',
      payload: {
        goal_id: goal.goal_id,
        name: goal.name,
        target: goal.target_paise,
        saved: goal.saved_paise,
      },
    });
    return { ...goal };
  }

  public contributeGoal(goalId: string, req: ContributeGoalRequest): GoalRecord {
    const goal = this.goals.find((g) => g.goal_id === goalId);
    if (!goal) throw new Error(`Goal ${goalId} not found`);

    // Move funds through ledger debit on source account
    const sourceAcc = this.accounts[req.source_account_id];
    if (sourceAcc && sourceAcc.balance_paise >= req.amount_paise) {
      this.executeTxnInternal(
        {
          idempotency_key: req.idempotency_key,
          account_id: req.source_account_id,
          counterparty_account_id: goal.account_id,
          direction: 'debit',
          amount_paise: req.amount_paise,
          merchant: `Savings Goal: ${goal.name}`,
          description: `Contribution toward ${goal.name}`,
        },
        'user',
        new Date().toISOString(),
        true,
      );
    }

    goal.saved_paise = Math.min(goal.target_paise, goal.saved_paise + req.amount_paise);
    goal.progress_pct = Math.min(
      100,
      Math.round((goal.saved_paise / Math.max(1, goal.target_paise)) * 100),
    );

    this.appendEvent({
      idempotency_key: `${req.idempotency_key}:goal`,
      type: 'goal.updated',
      account_id: goal.account_id,
      account_type: this.accounts[goal.account_id]?.account_type ?? 'family_teen',
      counterparty_account_id: null,
      direction: null,
      amount_paise: null,
      source: 'user',
      payload: {
        goal_id: goal.goal_id,
        name: goal.name,
        target: goal.target_paise,
        saved: goal.saved_paise,
      },
    });
    return { ...goal };
  }

  // ---------- Business Endpoints (Person 4) ----------

  public getBusinessCashflow(from = '2026-11-20', to = '2026-12-04'): BusinessCashflowResponse {
    const dates = [
      '2026-11-21', '2026-11-22', '2026-11-23', '2026-11-24', '2026-11-25',
      '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30',
      '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04',
    ];
    const baseIn = [480, 320, 910, 640, 1240, 780, 520, 860, 410, 1480, 920, 760, 1140, 840];
    const baseOut = [390, 280, 620, 510, 890, 640, 410, 580, 720, 940, 610, 820, 710, 590];

    // Fold any newly paid invoices or live business txns into today's figure
    const paidInvoicesCount = this.invoices.filter((i) => i.status === 'paid').length;
    const bonusInflow = Math.max(0, paidInvoicesCount - 1) * 14500000;

    const series = dates.map((date, i) => {
      const inflow = baseIn[i] * 10000 + (i === dates.length - 1 ? bonusInflow : 0);
      const outflow = baseOut[i] * 10000;
      return {
        date,
        inflow_paise: inflow,
        outflow_paise: outflow,
        net_paise: inflow - outflow,
      };
    });

    const totalInflow = series.reduce((s, p) => s + p.inflow_paise, 0);
    const totalOutflow = series.reduce((s, p) => s + p.outflow_paise, 0);

    return {
      account_id: 'acc_business_01',
      from,
      to,
      total_inflow_paise: totalInflow,
      total_outflow_paise: totalOutflow,
      net_cashflow_paise: totalInflow - totalOutflow,
      series,
    };
  }

  public getBusinessSales(): BusinessSalesResponse {
    const settled = this.sales
      .filter((s) => s.status === 'settled')
      .reduce((sum, s) => sum + s.amount_paise, 0);
    const pending = this.sales
      .filter((s) => s.status === 'pending')
      .reduce((sum, s) => sum + s.amount_paise, 0);
    return {
      sales: this.sales.map((s) => ({ ...s })),
      total_sales_paise: settled + pending,
      settled_paise: settled,
      pending_paise: pending,
    };
  }

  public getBusinessInventory(): BusinessInventoryResponse {
    const totalStock = this.inventory.reduce((s, i) => s + i.stock_value_paise, 0);
    const totalExpense = this.inventory.reduce((s, i) => s + i.monthly_expense_paise, 0);
    const lowStock = this.inventory.filter((i) => i.status !== 'healthy').length;
    return {
      items: this.inventory.map((i) => ({ ...i })),
      total_stock_value_paise: totalStock,
      total_inventory_expense_paise: totalExpense,
      low_stock_count: lowStock,
    };
  }

  public getBusinessInvoices(status?: string): BusinessInvoicesResponse {
    const list =
      status && status !== 'all'
        ? this.invoices.filter((i) => i.status === status)
        : this.invoices;
    const pendingTotal = this.invoices
      .filter((i) => i.status === 'pending')
      .reduce((s, i) => s + i.amount_paise, 0);
    const overdueTotal = this.invoices
      .filter((i) => i.status === 'overdue')
      .reduce((s, i) => s + i.amount_paise, 0);
    const paidTotal = this.invoices
      .filter((i) => i.status === 'paid')
      .reduce((s, i) => s + i.amount_paise, 0);

    return {
      invoices: list.map((i) => ({ ...i })),
      pending_total_paise: pendingTotal,
      overdue_total_paise: overdueTotal,
      paid_total_paise: paidTotal,
    };
  }

  public payBusinessInvoice(
    invoiceId: string,
    idempotencyKey: string,
  ): { invoice: InvoiceRecord; txn_result: SubmitTransactionResponse } {
    const inv = this.invoices.find((i) => i.invoice_id === invoiceId);
    if (!inv) throw new Error(`Invoice ${invoiceId} not found`);

    if (inv.status === 'paid') {
      return {
        invoice: { ...inv },
        txn_result: {
          status: 'posted',
          request_event_id: `already_paid_${invoiceId}`,
          idempotent_replay: true,
        },
      };
    }

    const txnRes = this.executeTxnInternal(
      {
        idempotency_key: idempotencyKey,
        account_id: 'acc_business_01',
        counterparty_account_id: 'ext_world',
        direction: 'credit',
        amount_paise: inv.amount_paise,
        merchant: inv.customer_name,
        description: `Invoice ${inv.invoice_id} payment — ${inv.description}`,
      },
      'user',
      new Date().toISOString(),
      true,
    );

    if (txnRes.status === 'posted') {
      inv.status = 'paid';
      inv.days_overdue = 0;
      inv.aging_bucket = 'current';
      // Also mark matching sale settled
      const matchingSale = this.sales.find(
        (s) => s.customer_name === inv.customer_name && s.status === 'pending',
      );
      if (matchingSale) {
        matchingSale.status = 'settled';
      }

      this.appendEvent({
        idempotency_key: `${idempotencyKey}:inv`,
        type: 'invoice.updated',
        account_id: 'acc_business_01',
        account_type: 'business',
        counterparty_account_id: null,
        direction: null,
        amount_paise: null,
        source: 'user',
        payload: {
          id: inv.invoice_id,
          due_date: inv.due_date,
          status: 'paid',
          customer_name: inv.customer_name,
        },
      });
    }

    return {
      invoice: { ...inv },
      txn_result: txnRes,
    };
  }

  public computeForecast(params: ForecastScenarioRequest, emitEvent = false): ForecastResponse {
    const account = this.accounts[params.account_id] ?? this.accounts.acc_business_01;
    const opening = account.balance_paise;
    const horizon = Math.max(7, Math.min(90, params.days || 30));

    const incomeMult = 1 + params.income_change_pct / 100;
    const expenseMult = 1 + params.expense_change_pct / 100;
    const delayDays = Math.max(0, Math.round(params.invoice_delay_days));

    // Pending/overdue receivable schedule
    const unpaidReceivables = this.invoices.filter((i) => i.status !== 'paid');
    const receivableSchedule = new Map<number, number>();
    unpaidReceivables.forEach((inv, idx) => {
      const baseDay = inv.status === 'overdue' ? 5 + idx * 4 : 11 + idx * 6;
      const arrivalDay = baseDay + delayDays;
      receivableSchedule.set(
        arrivalDay,
        (receivableSchedule.get(arrivalDay) ?? 0) + Math.round(inv.amount_paise * incomeMult),
      );
    });

    const startDate = new Date('2026-12-05T00:00:00Z');
    const series: ForecastBandPoint[] = [];
    let p50Running = opening;
    let shortageDate: string | null = null;
    let minP10 = opening;

    for (let d = 1; d <= horizon; d++) {
      const dt = new Date(startDate.getTime() + (d - 1) * 86400 * 1000);
      const dateStr = dt.toISOString().slice(0, 10);

      // Baseline daily studio operating inflow & outflow (paise)
      const baseDailyIn = (d % 7 === 0 ? 1800000 : 3200000) * incomeMult;
      // Fixed payroll & kiln rent milestones on days 10, 18, 25 create authentic cash pressure
      const milestoneOut =
        d === 10 ? 28000000 : d === 18 ? 34000000 : d === 25 ? 24000000 : 0;
      const baseDailyOut = (4100000 + milestoneOut) * expenseMult;
      const receivableIn = receivableSchedule.get(d) ?? 0;

      p50Running = Math.round(p50Running + baseDailyIn + receivableIn - baseDailyOut);

      // Confidence band widens realistically with sqrt(d)
      const spread = Math.round(4800000 * Math.sqrt(d) * (1 + Math.abs(delayDays) * 0.025));
      const p10 = p50Running - spread;
      const p90 = p50Running + Math.round(spread * 0.88);

      if (p10 < minP10) minP10 = p10;
      if (shortageDate === null && p10 < 0) {
        shortageDate = dateStr;
      }

      series.push({
        date: dateStr,
        p10_paise: p10,
        p50_paise: p50Running,
        p90_paise: p90,
      });
    }

    if (emitEvent) {
      this.appendEvent({
        idempotency_key: `fc_${Date.now()}`,
        type: 'forecast.updated',
        account_id: account.account_id,
        account_type: account.account_type,
        counterparty_account_id: null,
        direction: null,
        amount_paise: null,
        source: 'user',
        payload: {
          horizon_days: horizon,
          p10: series.map((s) => s.p10_paise),
          p50: series.map((s) => s.p50_paise),
          p90: series.map((s) => s.p90_paise),
          shortage_date: shortageDate,
        },
      });
    }

    return {
      account_id: account.account_id,
      horizon_days: horizon,
      opening_balance_paise: opening,
      shortage_date: shortageDate,
      minimum_p10_paise: minP10,
      series,
      assumptions: {
        income_change_pct: params.income_change_pct,
        expense_change_pct: params.expense_change_pct,
        invoice_delay_days: delayDays,
      },
    };
  }

  // ---------- Demo & Resilience Endpoints ----------

  public triggerDemoAnomaly(): DemoActionResponse {
    const keyBase = `demo_anom_${Date.now()}`;
    const amount = 2150000; // ₹21,500.00
    const first = this.executeTxnInternal(
      {
        idempotency_key: `${keyBase}_a`,
        account_id: 'acc_business_01',
        counterparty_account_id: 'ext_world',
        direction: 'debit',
        amount_paise: amount,
        merchant: 'Deccan Kiln Logistics',
        description: 'Express ceramic kiln freight invoice #772',
      },
      'sandbox',
      new Date().toISOString(),
      true,
    );
    const second = this.executeTxnInternal(
      {
        idempotency_key: `${keyBase}_b`,
        account_id: 'acc_business_01',
        counterparty_account_id: 'ext_world',
        direction: 'debit',
        amount_paise: amount,
        merchant: 'Deccan Kiln Logistics',
        description: 'Near-duplicate freight debit #772-R',
      },
      'sandbox',
      new Date().toISOString(),
      true,
    );

    const refId = second.createdEventId ?? second.request_event_id;
    const matchedId = first.createdEventId ?? first.request_event_id;
    const reason = 'Near-duplicate ₹21,500.00 debit to Deccan Kiln Logistics within 3 seconds';

    const anomEvt = this.appendEvent({
      idempotency_key: `${keyBase}_flag`,
      type: 'anomaly.flagged',
      account_id: 'acc_business_01',
      account_type: 'business',
      counterparty_account_id: 'ext_world',
      direction: 'debit',
      amount_paise: amount,
      source: 'sandbox',
      payload: {
        event_ref: refId,
        kind: 'near_duplicate',
        score: 0.98,
        matched_event_id: matchedId,
        merchant: 'Deccan Kiln Logistics',
        reason,
      },
    });

    this.anomalies.unshift({
      anomaly_id: this.nextId('anom'),
      event_ref: refId,
      matched_event_id: matchedId,
      account_id: 'acc_business_01',
      merchant: 'Deccan Kiln Logistics',
      amount_paise: amount,
      kind: 'near_duplicate',
      score: 0.98,
      reason,
      detected_at: anomEvt.occurred_at,
      seq: anomEvt.seq,
    });

    const insightId = this.nextId('ins');
    const insight: InsightRecord = {
      insight_id: insightId,
      account_id: 'acc_business_01',
      title: 'Duplicate vendor charge flagged on Deccan Kiln Logistics',
      message:
        'A ₹21,500.00 debit matched an identical settlement posted moments earlier (confidence 98%). Hold vendor disbursement or initiate reversal.',
      severity: 'critical',
      related_event_ids: [refId, matchedId],
      created_at: anomEvt.occurred_at,
    };
    this.insights.unshift(insight);

    this.appendEvent({
      idempotency_key: `${keyBase}_ins`,
      type: 'insight.created',
      account_id: 'acc_business_01',
      account_type: 'business',
      counterparty_account_id: null,
      direction: null,
      amount_paise: null,
      source: 'sandbox',
      payload: {
        insight_id: insightId,
        title: insight.title,
        message: insight.message,
        severity: insight.severity,
        related_event_ids: insight.related_event_ids,
      },
    });

    return {
      ok: true,
      message: 'Near-duplicate anomaly injected and flagged',
      event_seq: this.seq,
    };
  }

  public armPaymentFailure(): DemoActionResponse {
    this.failureArmed = true;
    // Immediately execute a sandbox payment that fails mid-flight so the theater shows txn.failed right away!
    const failedRes = this.executeTxnInternal(
      {
        idempotency_key: `demo_fail_${Date.now()}`,
        account_id: 'acc_business_01',
        counterparty_account_id: 'ext_world',
        direction: 'debit',
        amount_paise: 760000,
        merchant: 'Karnataka Ceramics Supplier',
        description: 'Mid-commit injected failure test batch',
      },
      'sandbox',
      new Date().toISOString(),
      true,
    );
    return {
      ok: true,
      message: `Injected mid-flight payment failure (${failedRes.request_event_id})`,
      event_seq: this.seq,
      failure_armed: false,
    };
  }

  public runLedgerReplay(): ReplayResponse {
    const t0 = performance.now();
    const replayedBalances: Record<string, number> = { ...this.seedBalances };

    let replayedCount = 0;
    for (const evt of this.events) {
      replayedCount += 1;
      if (evt.type === 'txn.created' && evt.amount_paise !== null && evt.direction !== null) {
        const delta = evt.direction === 'credit' ? evt.amount_paise : -evt.amount_paise;
        replayedBalances[evt.account_id] = (replayedBalances[evt.account_id] ?? 0) + delta;
      }
    }

    const comparisons = Object.values(this.accounts).map((acc) => {
      const replayed = replayedBalances[acc.account_id] ?? acc.balance_paise;
      return {
        account_id: acc.account_id,
        name: acc.name,
        stored_balance_paise: acc.balance_paise,
        replayed_balance_paise: replayed,
        matches: acc.balance_paise === replayed,
      };
    });

    const allMatch = comparisons.every((c) => c.matches);
    const replayEvt = this.appendEvent({
      idempotency_key: `replay_${Date.now()}`,
      type: 'replay.completed',
      account_id: 'acc_business_01',
      account_type: 'business',
      counterparty_account_id: null,
      direction: null,
      amount_paise: null,
      source: 'user',
      payload: {
        events_replayed: replayedCount,
        balances_match: allMatch,
      },
    });

    const durationMs = Math.max(12, Math.round(performance.now() - t0) + 18);

    return {
      events_replayed: replayedCount,
      balances_match: allMatch,
      duration_ms: durationMs,
      comparisons,
      event_seq: replayEvt.seq,
    };
  }

  public stepSimulator(): DemoActionResponse {
    const preset = SIMULATOR_PRESETS[this.simulatorIndex % SIMULATOR_PRESETS.length];
    this.simulatorIndex += 1;
    const jitter = ((this.simulatorIndex * 37) % 15) * 1000;
    const res = this.executeTxnInternal(
      {
        idempotency_key: `sim_${this.simulatorIndex}_${Date.now()}`,
        account_id: preset.account_id,
        counterparty_account_id: preset.counterparty_account_id,
        direction: preset.direction,
        amount_paise: preset.amount_paise + jitter,
        merchant: preset.merchant,
        description: preset.description,
      },
      'sandbox',
      new Date().toISOString(),
      true,
    );
    return {
      ok: true,
      message: `Simulated ${preset.merchant} (${res.status})`,
      event_seq: this.seq,
      simulator_running: this.isSimulatorRunning(),
    };
  }

  public startSimulator(): DemoActionResponse {
    if (!this.simulatorTimer) {
      this.stepSimulator();
      this.simulatorTimer = setInterval(() => {
        this.stepSimulator();
      }, 3200);
    }
    return {
      ok: true,
      message: 'Sandbox transaction simulator started (every 3.2s)',
      event_seq: this.seq,
      simulator_running: true,
    };
  }

  public stopSimulator(): DemoActionResponse {
    if (this.simulatorTimer) {
      clearInterval(this.simulatorTimer);
      this.simulatorTimer = null;
    }
    return {
      ok: true,
      message: 'Sandbox transaction simulator stopped',
      event_seq: this.seq,
      simulator_running: false,
    };
  }
}

export const mockBackendSingleton = new MockFinNexusBackend();
