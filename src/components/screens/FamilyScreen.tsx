import { useState, type FormEvent } from 'react';
import {
  Check,
  Clock,
  Lock,
  PiggyBank,
  Plus,
  Settings2,
  ShieldAlert,
  Snowflake,
  Unlock,
  X,
} from 'lucide-react';
import { useFinNexusStore } from '../../store/useFinNexusStore';
import { formatPaise, rupeesToPaise } from '../../lib/money';
import { generateIdempotencyKey } from '../../lib/eventReducer';
import type { TeenProfile } from '../../types/finnexus';
import { PanelFrame } from '../ui/PanelFrame';

const ALL_CATEGORIES = ['Gaming', 'Crypto', 'Electronics', 'Dining', 'General Retail', 'Education'];

export function FamilyScreen() {
  const familyOverview = useFinNexusStore((s) => s.familyOverview);
  const approvals = useFinNexusStore((s) => s.approvals);
  const budgets = useFinNexusStore((s) => s.budgets);
  const goals = useFinNexusStore((s) => s.goals);
  const loading = useFinNexusStore((s) => s.loading);
  const error = useFinNexusStore((s) => s.error);
  const refreshAllData = useFinNexusStore((s) => s.refreshAllData);

  const updateTeenAllowance = useFinNexusStore((s) => s.updateTeenAllowance);
  const updateTeenLimits = useFinNexusStore((s) => s.updateTeenLimits);
  const updateTeenFreeze = useFinNexusStore((s) => s.updateTeenFreeze);
  const decideApproval = useFinNexusStore((s) => s.decideApproval);
  const createBudget = useFinNexusStore((s) => s.createBudget);
  const createGoal = useFinNexusStore((s) => s.createGoal);
  const contributeGoal = useFinNexusStore((s) => s.contributeGoal);

  const [editingTeenId, setEditingTeenId] = useState<string | null>(null);
  const [allowanceInput, setAllowanceInput] = useState('');
  const [cadenceInput, setCadenceInput] = useState<'weekly' | 'monthly'>('weekly');
  const [perTxnInput, setPerTxnInput] = useState('');
  const [dailyInput, setDailyInput] = useState('');
  const [approvalThreshInput, setApprovalThreshInput] = useState('');
  const [blockedCatsInput, setBlockedCatsInput] = useState<string[]>([]);

  const [approvalTab, setApprovalTab] = useState<'pending' | 'all'>('pending');

  // New Budget Form
  const [showBudgetForm, setShowBudgetForm] = useState(false);
  const [budgetCategory, setBudgetCategory] = useState('');
  const [budgetLimitRupees, setBudgetLimitRupees] = useState('');
  const [budgetFormError, setBudgetFormError] = useState<string | null>(null);

  // New Goal Form
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [goalAccount, setGoalAccount] = useState('acc_teen_01');
  const [goalName, setGoalName] = useState('');
  const [goalTargetRupees, setGoalTargetRupees] = useState('');
  const [goalDate, setGoalDate] = useState('2027-04-30');
  const [goalFormError, setGoalFormError] = useState<string | null>(null);

  const openTeenEditor = (teen: TeenProfile) => {
    setEditingTeenId(teen.account_id);
    setAllowanceInput(String(teen.allowance_paise / 100));
    setCadenceInput(teen.allowance_cadence);
    setPerTxnInput(String(teen.per_txn_limit_paise / 100));
    setDailyInput(String(teen.daily_limit_paise / 100));
    setApprovalThreshInput(String(teen.approval_threshold_paise / 100));
    setBlockedCatsInput([...teen.blocked_categories]);
  };

  const handleSaveTeenControls = async (e: FormEvent, accountId: string) => {
    e.preventDefault();
    const allowancePaise = rupeesToPaise(allowanceInput);
    const perTxnPaise = rupeesToPaise(perTxnInput);
    const dailyPaise = rupeesToPaise(dailyInput);
    const thresholdPaise = rupeesToPaise(approvalThreshInput);
    if (
      Number.isNaN(allowancePaise) ||
      allowancePaise < 0 ||
      Number.isNaN(perTxnPaise) ||
      perTxnPaise <= 0 ||
      Number.isNaN(dailyPaise) ||
      dailyPaise <= 0 ||
      Number.isNaN(thresholdPaise) ||
      thresholdPaise < 0
    ) {
      return;
    }

    await updateTeenAllowance(accountId, {
      allowance_paise: allowancePaise,
      cadence: cadenceInput,
    });
    await updateTeenLimits(accountId, {
      per_txn_limit_paise: perTxnPaise,
      daily_limit_paise: dailyPaise,
      approval_threshold_paise: thresholdPaise,
      blocked_categories: blockedCatsInput,
    });
    setEditingTeenId(null);
  };

  const toggleBlockedCategory = (cat: string) => {
    setBlockedCatsInput((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    );
  };

  const handleCreateBudget = async (e: FormEvent) => {
    e.preventDefault();
    const limitPaise = rupeesToPaise(budgetLimitRupees);
    if (!budgetCategory.trim() || Number.isNaN(limitPaise) || limitPaise <= 0) {
      setBudgetFormError('Enter a category name and a positive INR limit.');
      return;
    }
    setBudgetFormError(null);
    await createBudget({
      account_id: 'acc_parent_01',
      category: budgetCategory.trim(),
      limit_paise: limitPaise,
    });
    setBudgetCategory('');
    setBudgetLimitRupees('');
    setShowBudgetForm(false);
  };

  const handleCreateGoal = async (e: FormEvent) => {
    e.preventDefault();
    const targetPaise = rupeesToPaise(goalTargetRupees);
    if (!goalName.trim() || Number.isNaN(targetPaise) || targetPaise <= 0) {
      setGoalFormError('Enter a goal title and a positive INR target.');
      return;
    }
    setGoalFormError(null);
    await createGoal({
      account_id: goalAccount,
      name: goalName.trim(),
      target_paise: targetPaise,
      target_date: goalDate,
    });
    setGoalName('');
    setGoalTargetRupees('');
    setShowGoalForm(false);
  };

  const visibleApprovals =
    approvalTab === 'pending'
      ? approvals.filter((a) => a.status === 'pending')
      : approvals;

  const teens = familyOverview?.teens ?? [];

  return (
    <div className="space-y-6">
      {/* Parent Overview KPI Bar */}
      <section aria-label="Parent overview" className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="fn-panel fn-glow-accent rounded-xl p-5 space-y-1.5">
          <p className="text-xs text-sky-400 font-medium">Parent Family Treasury (acc_parent_01)</p>
          <p className="text-3xl font-mono tabular-nums font-semibold text-slate-50">
            {formatPaise(familyOverview?.parent_account.balance_paise ?? 0)}
          </p>
          <p className="text-xs text-slate-400">Funds allowances, goals, and shared family budgets</p>
        </div>

        <div className="fn-panel rounded-xl p-5 space-y-1.5">
          <p className="text-xs text-slate-400 font-medium">Combined Teen Wallets (3 accounts)</p>
          <p className="text-3xl font-mono tabular-nums font-semibold text-slate-50">
            {formatPaise(familyOverview?.total_teen_balance_paise ?? 0)}
          </p>
          <p className="text-xs text-slate-400">
            {teens.filter((t) => t.frozen).length} frozen · {teens.filter((t) => !t.frozen).length} active
          </p>
        </div>

        <div className="fn-panel rounded-xl p-5 space-y-1.5">
          <p className="text-xs text-amber-400 font-medium">Pending Approval Queue</p>
          <p
            className="text-3xl font-mono tabular-nums font-semibold text-slate-50"
            data-testid="pending-approval-count"
          >
            {approvals.filter((a) => a.status === 'pending').length}
          </p>
          <p className="text-xs text-slate-400">
            Held purchases awaiting parent allow or reject decision
          </p>
        </div>
      </section>

      {/* Three Teen Cards with Allowance, Limits & Freeze Controls */}
      <section aria-label="Teen accounts" className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {teens.map((teen) => {
          const isEditing = editingTeenId === teen.account_id;
          const dailyPct = Math.min(
            100,
            Math.round((teen.daily_spent_paise / Math.max(1, teen.daily_limit_paise)) * 100),
          );

          return (
            <div
              key={teen.account_id}
              className={`fn-panel rounded-xl p-5 flex flex-col justify-between gap-4 ${
                teen.frozen ? 'border-amber-400/40' : ''
              }`}
              data-testid={`teen-card-${teen.account_id}`}
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span className="font-mono text-slate-300">{teen.account_id}</span>
                      <span aria-hidden="true">·</span>
                      <span>Age {teen.age}</span>
                      <span aria-hidden="true">·</span>
                      {teen.frozen ? (
                        <span className="inline-flex items-center gap-1 text-amber-400 font-medium">
                          <Snowflake className="w-3.5 h-3.5" aria-hidden="true" />
                          Frozen
                        </span>
                      ) : (
                        <span className="text-emerald-400 font-medium">Active</span>
                      )}
                    </div>
                    <h2 className="text-lg font-semibold text-slate-100 mt-1">{teen.name}</h2>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      void updateTeenFreeze(teen.account_id, {
                        frozen: !teen.frozen,
                        reason: !teen.frozen ? 'Frozen by parent from Family Controls' : 'Unfrozen by parent',
                      })
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      teen.frozen
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/35 hover:bg-emerald-500/25'
                        : 'bg-amber-500/15 text-amber-300 border border-amber-400/35 hover:bg-amber-500/25'
                    }`}
                  >
                    {teen.frozen ? (
                      <>
                        <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                        Unfreeze
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                        Freeze Card
                      </>
                    )}
                  </button>
                </div>

                <div>
                  <p className="text-2xl font-mono tabular-nums font-semibold text-slate-50">
                    {formatPaise(teen.balance_paise)}
                  </p>
                  <p className="text-xs text-slate-400 mt-1 font-mono tabular-nums">
                    Allowance: {formatPaise(teen.allowance_paise, false)} / {teen.allowance_cadence}
                  </p>
                </div>

                {/* Daily spend progress */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Today&apos;s Spend</span>
                    <span className="font-mono tabular-nums text-slate-200">
                      {formatPaise(teen.daily_spent_paise, false)} /{' '}
                      {formatPaise(teen.daily_limit_paise, false)}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        dailyPct >= 85 ? 'bg-amber-400' : 'bg-sky-400'
                      }`}
                      style={{ width: `${dailyPct}%` }}
                    />
                  </div>
                </div>

                {!isEditing ? (
                  <dl className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-800/80 text-xs">
                    <div>
                      <dt className="text-slate-400">Approval Above</dt>
                      <dd className="font-mono tabular-nums text-slate-200 font-medium mt-0.5">
                        {formatPaise(teen.approval_threshold_paise, false)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Hard Per-Txn Cap</dt>
                      <dd className="font-mono tabular-nums text-slate-200 font-medium mt-0.5">
                        {formatPaise(teen.per_txn_limit_paise, false)}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-slate-400">Blocked Categories</dt>
                      <dd className="text-rose-300 mt-0.5">
                        {teen.blocked_categories.length > 0
                          ? teen.blocked_categories.join(' · ')
                          : 'None'}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <form
                    onSubmit={(e) => void handleSaveTeenControls(e, teen.account_id)}
                    className="pt-3 border-t border-slate-800/80 space-y-3 text-xs"
                  >
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label
                          htmlFor={`allow-${teen.account_id}`}
                          className="block text-slate-400 mb-1"
                        >
                          Allowance (₹)
                        </label>
                        <input
                          id={`allow-${teen.account_id}`}
                          type="number"
                          min="0"
                          value={allowanceInput}
                          onChange={(e) => setAllowanceInput(e.target.value)}
                          className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-2.5 py-1.5 font-mono text-slate-100"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`cadence-${teen.account_id}`}
                          className="block text-slate-400 mb-1"
                        >
                          Cadence
                        </label>
                        <select
                          id={`cadence-${teen.account_id}`}
                          value={cadenceInput}
                          onChange={(e) =>
                            setCadenceInput(e.target.value as 'weekly' | 'monthly')
                          }
                          className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-2.5 py-1.5 text-slate-100"
                        >
                          <option value="weekly">Weekly</option>
                          <option value="monthly">Monthly</option>
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor={`thresh-${teen.account_id}`}
                          className="block text-slate-400 mb-1"
                        >
                          Approval Above (₹)
                        </label>
                        <input
                          id={`thresh-${teen.account_id}`}
                          type="number"
                          min="0"
                          value={approvalThreshInput}
                          onChange={(e) => setApprovalThreshInput(e.target.value)}
                          className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-2.5 py-1.5 font-mono text-slate-100"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`cap-${teen.account_id}`}
                          className="block text-slate-400 mb-1"
                        >
                          Per-Txn Cap (₹)
                        </label>
                        <input
                          id={`cap-${teen.account_id}`}
                          type="number"
                          min="1"
                          value={perTxnInput}
                          onChange={(e) => setPerTxnInput(e.target.value)}
                          className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-2.5 py-1.5 font-mono text-slate-100"
                        />
                      </div>
                      <div className="col-span-2">
                        <label
                          htmlFor={`daily-${teen.account_id}`}
                          className="block text-slate-400 mb-1"
                        >
                          Daily Limit (₹)
                        </label>
                        <input
                          id={`daily-${teen.account_id}`}
                          type="number"
                          min="1"
                          value={dailyInput}
                          onChange={(e) => setDailyInput(e.target.value)}
                          className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-2.5 py-1.5 font-mono text-slate-100"
                        />
                      </div>
                    </div>

                    <div>
                      <span className="block text-slate-400 mb-1.5">Blocked Categories</span>
                      <div className="flex flex-wrap gap-1.5">
                        {ALL_CATEGORIES.map((cat) => {
                          const blocked = blockedCatsInput.includes(cat);
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => toggleBlockedCategory(cat)}
                              className={`px-2 py-1 rounded text-xs border cursor-pointer transition-colors ${
                                blocked
                                  ? 'bg-rose-500/20 border-rose-500/50 text-rose-200'
                                  : 'bg-slate-800/70 border-slate-700 text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              {blocked ? `Blocked: ${cat}` : cat}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded-lg bg-sky-500 text-slate-950 font-semibold hover:bg-sky-400 cursor-pointer"
                      >
                        Save Rules
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingTeenId(null)}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-slate-100 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {!isEditing && (
                <button
                  type="button"
                  onClick={() => openTeenEditor(teen)}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-slate-800/70 border border-slate-700/80 text-slate-200 hover:border-sky-400/50 hover:text-sky-300 transition-colors cursor-pointer"
                >
                  <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Edit Allowance &amp; Limits
                </button>
              )}
            </div>
          );
        })}
      </section>

      {/* Approvals Queue + Budgets + Savings Goals */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Approval Queue */}
        <PanelFrame
          title="Purchase Approval Queue"
          subtitle="Approving calls resume_txn() and posts directly to the teen ledger"
          className="xl:col-span-5"
          loading={loading && !familyOverview}
          empty={visibleApprovals.length === 0}
          emptyTitle={approvalTab === 'pending' ? 'No pending requests' : 'No approval history'}
          emptyMessage="When a teen purchase exceeds their single-transaction threshold, it appears here for instant review."
          error={error}
          onRetry={() => void refreshAllData()}
          action={
            <div className="flex items-center gap-1 bg-[#0B1120] p-1 rounded-lg border border-slate-800">
              <button
                type="button"
                onClick={() => setApprovalTab('pending')}
                className={`px-2.5 py-1 text-xs rounded-md font-medium cursor-pointer ${
                  approvalTab === 'pending'
                    ? 'bg-sky-500/20 text-sky-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Pending ({approvals.filter((a) => a.status === 'pending').length})
              </button>
              <button
                type="button"
                onClick={() => setApprovalTab('all')}
                className={`px-2.5 py-1 text-xs rounded-md font-medium cursor-pointer ${
                  approvalTab === 'all'
                    ? 'bg-sky-500/20 text-sky-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                All ({approvals.length})
              </button>
            </div>
          }
        >
          <div className="divide-y divide-slate-800/80" data-testid="approval-queue-list">
            {visibleApprovals.map((apr) => (
              <div key={apr.approval_id} className="py-4 first:pt-0 last:pb-0 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span className="font-semibold text-slate-200">{apr.teen_name}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{apr.account_id}</span>
                      <span aria-hidden="true">·</span>
                      <span>{apr.category}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-100 mt-1">{apr.merchant}</h3>
                    <p className="text-xs text-slate-400 mt-0.5">{apr.reason}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono tabular-nums text-base font-semibold text-amber-300">
                      {formatPaise(apr.amount_paise)}
                    </div>
                    <div className="text-xs mt-0.5">
                      {apr.status === 'pending' && (
                        <span className="inline-flex items-center gap-1 text-amber-400">
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          Pending
                        </span>
                      )}
                      {apr.status === 'approved' && (
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <Check className="w-3 h-3" aria-hidden="true" />
                          Approved
                        </span>
                      )}
                      {apr.status === 'rejected' && (
                        <span className="inline-flex items-center gap-1 text-rose-400">
                          <X className="w-3 h-3" aria-hidden="true" />
                          Rejected
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {apr.status === 'pending' && (
                  <div className="flex items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        void decideApproval(apr.approval_id, { decision: 'approved' })
                      }
                      aria-label={`Approve ${apr.merchant} for ${apr.teen_name}`}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-400/40 hover:bg-emerald-500/25 transition-colors cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      Approve &amp; Post
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void decideApproval(apr.approval_id, { decision: 'rejected' })
                      }
                      aria-label={`Reject ${apr.merchant} for ${apr.teen_name}`}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/40 hover:bg-rose-500/25 transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </PanelFrame>

        {/* Budgets */}
        <PanelFrame
          title="Category Budgets"
          subtitle="December spend tracking with warning & exceeded thresholds"
          className="xl:col-span-3"
          loading={loading && budgets.length === 0}
          empty={budgets.length === 0}
          error={error}
          onRetry={() => void refreshAllData()}
          action={
            <button
              type="button"
              onClick={() => setShowBudgetForm((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 text-sky-300 border border-slate-700 hover:border-sky-400/50 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              New
            </button>
          }
        >
          <div className="space-y-4">
            {showBudgetForm && (
              <form
                onSubmit={(e) => void handleCreateBudget(e)}
                className="p-3.5 rounded-lg bg-[#0B1120] border border-slate-800 space-y-2.5 text-xs"
              >
                <div>
                  <label htmlFor="new-budget-cat" className="block text-slate-400 mb-1">
                    Category
                  </label>
                  <input
                    id="new-budget-cat"
                    type="text"
                    value={budgetCategory}
                    onChange={(e) => setBudgetCategory(e.target.value)}
                    placeholder="e.g. Transport"
                    className="w-full rounded-md bg-[#111827] border border-slate-700 px-2.5 py-1.5 text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="new-budget-limit" className="block text-slate-400 mb-1">
                    Monthly Limit (₹)
                  </label>
                  <input
                    id="new-budget-limit"
                    type="number"
                    min="1"
                    value={budgetLimitRupees}
                    onChange={(e) => setBudgetLimitRupees(e.target.value)}
                    placeholder="15000"
                    className="w-full rounded-md bg-[#111827] border border-slate-700 px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </div>
                {budgetFormError && <p className="text-rose-400">{budgetFormError}</p>}
                <button
                  type="submit"
                  className="w-full py-1.5 rounded-md bg-sky-500 text-slate-950 font-semibold hover:bg-sky-400 cursor-pointer"
                >
                  Create Budget
                </button>
              </form>
            )}

            <div className="space-y-4">
              {budgets.map((b) => {
                const barColor =
                  b.status === 'exceeded'
                    ? 'bg-rose-500'
                    : b.status === 'warning'
                      ? 'bg-amber-400'
                      : 'bg-emerald-400';
                const statusLabel =
                  b.status === 'exceeded'
                    ? 'Exceeded'
                    : b.status === 'warning'
                      ? 'Near Limit'
                      : 'On Track';
                const statusTone =
                  b.status === 'exceeded'
                    ? 'text-rose-400'
                    : b.status === 'warning'
                      ? 'text-amber-400'
                      : 'text-emerald-400';

                return (
                  <div key={b.budget_id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-100">{b.category}</span>
                      <span className={`font-medium inline-flex items-center gap-1 ${statusTone}`}>
                        {b.status === 'exceeded' && (
                          <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                        )}
                        {statusLabel} ({b.utilization_pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${barColor}`}
                        style={{ width: `${Math.min(100, b.utilization_pct)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-400">
                      <span>{formatPaise(b.spent_paise, false)} spent</span>
                      <span>Limit {formatPaise(b.limit_paise, false)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </PanelFrame>

        {/* Savings Goals */}
        <PanelFrame
          title="Family & Teen Savings Goals"
          subtitle="Contribute directly from Family Treasury via idempotent ledger transfer"
          className="xl:col-span-4"
          loading={loading && goals.length === 0}
          empty={goals.length === 0}
          error={error}
          onRetry={() => void refreshAllData()}
          action={
            <button
              type="button"
              onClick={() => setShowGoalForm((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 text-sky-300 border border-slate-700 hover:border-sky-400/50 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              New Goal
            </button>
          }
        >
          <div className="space-y-4">
            {showGoalForm && (
              <form
                onSubmit={(e) => void handleCreateGoal(e)}
                className="p-3.5 rounded-lg bg-[#0B1120] border border-slate-800 space-y-2.5 text-xs"
              >
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="new-goal-acc" className="block text-slate-400 mb-1">
                      Account
                    </label>
                    <select
                      id="new-goal-acc"
                      value={goalAccount}
                      onChange={(e) => setGoalAccount(e.target.value)}
                      className="w-full rounded-md bg-[#111827] border border-slate-700 px-2 py-1.5 text-slate-100"
                    >
                      <option value="acc_teen_01">Aarav (acc_teen_01)</option>
                      <option value="acc_teen_02">Diya (acc_teen_02)</option>
                      <option value="acc_teen_03">Kabir (acc_teen_03)</option>
                      <option value="acc_parent_01">Verma Family</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="new-goal-date" className="block text-slate-400 mb-1">
                      Target Date
                    </label>
                    <input
                      id="new-goal-date"
                      type="date"
                      value={goalDate}
                      onChange={(e) => setGoalDate(e.target.value)}
                      className="w-full rounded-md bg-[#111827] border border-slate-700 px-2 py-1.5 text-slate-100"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="new-goal-name" className="block text-slate-400 mb-1">
                    Goal Name
                  </label>
                  <input
                    id="new-goal-name"
                    type="text"
                    value={goalName}
                    onChange={(e) => setGoalName(e.target.value)}
                    placeholder="e.g. Science Fair Microscope"
                    className="w-full rounded-md bg-[#111827] border border-slate-700 px-2.5 py-1.5 text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="new-goal-target" className="block text-slate-400 mb-1">
                    Target Amount (₹)
                  </label>
                  <input
                    id="new-goal-target"
                    type="number"
                    min="1"
                    value={goalTargetRupees}
                    onChange={(e) => setGoalTargetRupees(e.target.value)}
                    placeholder="10000"
                    className="w-full rounded-md bg-[#111827] border border-slate-700 px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </div>
                {goalFormError && <p className="text-rose-400">{goalFormError}</p>}
                <button
                  type="submit"
                  className="w-full py-1.5 rounded-md bg-sky-500 text-slate-950 font-semibold hover:bg-sky-400 cursor-pointer"
                >
                  Save Goal
                </button>
              </form>
            )}

            <div className="divide-y divide-slate-800/80">
              {goals.map((g) => (
                <div key={g.goal_id} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-100">{g.name}</h3>
                      <p className="text-xs text-slate-400">
                        {g.owner_name} · Target {g.target_date}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={g.saved_paise >= g.target_paise}
                      onClick={() =>
                        void contributeGoal(g.goal_id, {
                          amount_paise: 100000, // ₹1,000 contribution
                          source_account_id: 'acc_parent_01',
                          idempotency_key: generateIdempotencyKey('goal_contrib'),
                        })
                      }
                      aria-label={`Contribute ₹1,000 to ${g.name}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-400/35 hover:bg-emerald-500/25 disabled:opacity-40 cursor-pointer shrink-0"
                    >
                      <PiggyBank className="w-3.5 h-3.5" aria-hidden="true" />
                      +₹1,000
                    </button>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-400"
                      style={{ width: `${g.progress_pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-400">
                    <span className="text-slate-200">{formatPaise(g.saved_paise, false)} saved</span>
                    <span>
                      {g.progress_pct}% of {formatPaise(g.target_paise, false)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </PanelFrame>
      </div>
    </div>
  );
}
