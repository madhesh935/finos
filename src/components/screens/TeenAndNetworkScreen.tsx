import { useMemo, useState, type FormEvent } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Flame,
  ListFilter,
  Network,
  PiggyBank,
  RefreshCw,
  Send,
  ShieldAlert,
  Snowflake,
  XCircle,
} from 'lucide-react';
import { useFinNexusStore } from '../../store/useFinNexusStore';
import { formatPaise, formatSignedPaise, rupeesToPaise } from '../../lib/money';
import { generateIdempotencyKey } from '../../lib/eventReducer';
import type { SubmitTransactionResponse } from '../../types/finnexus';
import { PanelFrame } from '../ui/PanelFrame';
import { EChartsView } from '../ui/EChartsView';

export function TeenAndNetworkScreen() {
  const session = useFinNexusStore((s) => s.session);
  const accounts = useFinNexusStore((s) => s.accounts);
  const familyOverview = useFinNexusStore((s) => s.familyOverview);
  const transactions = useFinNexusStore((s) => s.transactions);
  const anomalies = useFinNexusStore((s) => s.anomalies);
  const goals = useFinNexusStore((s) => s.goals);
  const loading = useFinNexusStore((s) => s.loading);
  const error = useFinNexusStore((s) => s.error);
  const refreshAllData = useFinNexusStore((s) => s.refreshAllData);
  const submitTransaction = useFinNexusStore((s) => s.submitTransaction);
  const contributeGoal = useFinNexusStore((s) => s.contributeGoal);

  const isOwner = session?.role === 'owner';
  const teens = familyOverview?.teens ?? [];

  const defaultTeenAccount =
    session?.role === 'teen'
      ? session.account_ids[0]
      : teens[0]?.account_id ?? 'acc_teen_01';

  const [selectedTeenAccount, setSelectedTeenAccount] = useState<string>(defaultTeenAccount);
  const activeTeenId = session?.role === 'teen' ? session.account_ids[0] : selectedTeenAccount;
  const activeTeen = teens.find((t) => t.account_id === activeTeenId) ?? teens[0];

  // Make a Purchase form with persistent idempotency_key reused on retry
  const [merchant, setMerchant] = useState('Crossword Bookstores');
  const [description, setDescription] = useState('Robotics & electronics field handbook');
  const [amountRupees, setAmountRupees] = useState('450');
  const [idempotencyKey, setIdempotencyKey] = useState(() => generateIdempotencyKey('teen_buy'));
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [lastResult, setLastResult] = useState<SubmitTransactionResponse | null>(null);

  // Network graph vs Flagged list toggle
  const [networkView, setNetworkView] = useState<'graph' | 'flagged'>('graph');

  const applyPreset = (preset: 'allow' | 'approval' | 'reject') => {
    setIdempotencyKey(generateIdempotencyKey('teen_buy'));
    setLastResult(null);
    setFormError(null);
    if (preset === 'allow') {
      setMerchant('Crossword Bookstores');
      setDescription('Physics Olympiad study workbook');
      setAmountRupees('450');
    } else if (preset === 'approval') {
      setMerchant('Croma Electronics');
      setDescription('Noise-cancelling study headphones');
      setAmountRupees('2200');
    } else {
      setMerchant('Steam Gaming Store');
      setDescription('PC game credits wallet voucher');
      setAmountRupees('800');
    }
  };

  const handleSubmitPurchase = async (e: FormEvent, isRetry = false) => {
    e.preventDefault();
    if (!activeTeen) return;

    const amountPaise = rupeesToPaise(amountRupees);
    if (!merchant.trim() || Number.isNaN(amountPaise) || amountPaise <= 0) {
      setFormError('Enter a merchant name and a valid positive INR amount.');
      return;
    }

    setFormError(null);
    setSubmitting(true);
    try {
      // Reuse the exact same idempotency_key on retry; generate fresh only when editing new purchase
      const res = await submitTransaction({
        idempotency_key: idempotencyKey,
        account_id: activeTeen.account_id,
        counterparty_account_id: 'ext_world',
        direction: 'debit',
        amount_paise: amountPaise,
        merchant: merchant.trim(),
        description: description.trim() || 'Teen wallet purchase',
      });
      setLastResult(res);
      if (!isRetry) {
        // Keep key visible so user can click "Retry Same Key" to verify idempotency,
        // or click "New Purchase Key" for a fresh payment.
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Purchase submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  const teenGoals = useMemo(
    () => goals.filter((g) => g.account_id === activeTeenId),
    [goals, activeTeenId],
  );

  const teenTxns = useMemo(
    () => transactions.filter((t) => t.account_id === activeTeenId),
    [transactions, activeTeenId],
  );

  // Transaction Network Graph (Apache ECharts force/circular graph)
  const networkOption = useMemo(() => {
    const anomalyEventRefs = new Set(anomalies.map((a) => a.event_ref));
    const nodeMap = new Map<
      string,
      {
        id: string;
        name: string;
        category: number;
        symbolSize: number;
        value: number;
        itemStyle?: { color: string; borderColor?: string; borderWidth?: number };
      }
    >();

    for (const acc of accounts) {
      nodeMap.set(acc.account_id, {
        id: acc.account_id,
        name: acc.name,
        category: 0,
        symbolSize: acc.account_type === 'business' ? 42 : 34,
        value: Math.round(acc.balance_paise / 100),
        itemStyle: { color: '#38BDF8', borderColor: '#0C1322', borderWidth: 2 },
      });
    }

    const links: Array<{
      source: string;
      target: string;
      value: number;
      lineStyle: { color: string; width: number; type?: 'solid' | 'dashed' };
    }> = [];

    for (const t of transactions.slice(0, 22)) {
      const merchantId = `m_${t.merchant}`;
      const isAnom = anomalyEventRefs.has(t.event_id);
      if (!nodeMap.has(merchantId)) {
        nodeMap.set(merchantId, {
          id: merchantId,
          name: t.merchant,
          category: isAnom ? 2 : 1,
          symbolSize: isAnom ? 30 : 20,
          value: Math.round(t.amount_paise / 100),
          itemStyle: {
            color: isAnom ? '#F43F5E' : t.direction === 'credit' ? '#34D399' : '#FB7185',
          },
        });
      } else if (isAnom) {
        const existing = nodeMap.get(merchantId)!;
        existing.category = 2;
        existing.symbolSize = 32;
        existing.itemStyle = { color: '#F43F5E', borderColor: '#FDA4AF', borderWidth: 2 };
      }

      links.push({
        source: t.direction === 'credit' ? merchantId : t.account_id,
        target: t.direction === 'credit' ? t.account_id : merchantId,
        value: Math.round(t.amount_paise / 100),
        lineStyle: {
          color: isAnom ? '#F43F5E' : t.direction === 'credit' ? '#34D399' : '#64748B',
          width: isAnom ? 3.5 : 1.5,
          type: isAnom ? 'dashed' : 'solid',
        },
      });
    }

    return {
      tooltip: {
        backgroundColor: '#0F172A',
        borderColor: '#334155',
        textStyle: { color: '#F1F5F9', fontSize: 12 },
        formatter: (params: { dataType: string; name: string; value?: number }) => {
          if (params.dataType === 'edge' && typeof params.value === 'number') {
            return `Transfer Flow: <strong style="font-family:IBM Plex Mono,monospace;color:#38BDF8">${formatPaise(params.value * 100, false)}</strong>`;
          }
          return `${params.name}${typeof params.value === 'number' ? `<br/><span style="font-family:IBM Plex Mono,monospace">${formatPaise(params.value * 100, false)}</span>` : ''}`;
        },
      },
      legend: {
        top: 0,
        left: 0,
        textStyle: { color: '#94A3B8', fontSize: 12 },
        data: ['FinNexus Account', 'Merchant / Counterparty', 'Flagged Anomaly Node'],
      },
      series: [
        {
          type: 'graph',
          layout: 'force',
          roam: true,
          draggable: true,
          force: {
            repulsion: 240,
            edgeLength: [70, 140],
            gravity: 0.08,
          },
          categories: [
            { name: 'FinNexus Account', itemStyle: { color: '#38BDF8' } },
            { name: 'Merchant / Counterparty', itemStyle: { color: '#94A3B8' } },
            { name: 'Flagged Anomaly Node', itemStyle: { color: '#F43F5E' } },
          ],
          label: {
            show: true,
            position: 'right',
            color: '#E2E8F0',
            fontSize: 11,
            formatter: (p: { name: string }) =>
              p.name.length > 20 ? `${p.name.slice(0, 18)}…` : p.name,
          },
          edgeSymbol: ['none', 'arrow'],
          edgeSymbolSize: 7,
          data: Array.from(nodeMap.values()),
          links,
        },
      ],
    };
  }, [accounts, transactions, anomalies]);

  return (
    <div className="space-y-6">
      {/* Owner Teen Selector Bar */}
      {isOwner && teens.length > 0 && (
        <div className="fn-panel rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="text-sm font-medium text-slate-200">
            Preview Teen Wallet Experience
          </div>
          <div className="flex items-center gap-1.5 bg-[#0B1120] p-1 rounded-lg border border-slate-800">
            {teens.map((t) => (
              <button
                key={t.account_id}
                type="button"
                onClick={() => {
                  setSelectedTeenAccount(t.account_id);
                  setLastResult(null);
                  setIdempotencyKey(generateIdempotencyKey('teen_buy'));
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                  activeTeenId === t.account_id
                    ? 'bg-sky-500/20 text-sky-300 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.name} ({t.account_id})
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Teen Balance & Policy Overview */}
      {activeTeen && (
        <section aria-label="Teen wallet summary" className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="fn-panel fn-glow-accent rounded-xl p-5 space-y-1.5 md:col-span-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-sky-400 font-medium">
                {activeTeen.name} · {activeTeen.account_id}
              </span>
              {activeTeen.frozen ? (
                <span className="inline-flex items-center gap-1 text-amber-400 font-semibold">
                  <Snowflake className="w-3.5 h-3.5" aria-hidden="true" />
                  Card Frozen
                </span>
              ) : (
                <span className="text-emerald-400 font-medium">Wallet Active</span>
              )}
            </div>
            <p
              className="text-3xl font-mono tabular-nums font-semibold text-slate-50"
              data-testid="teen-balance-display"
            >
              {formatPaise(activeTeen.balance_paise)}
            </p>
            <p className="text-xs text-slate-400 font-mono tabular-nums">
              Allowance {formatPaise(activeTeen.allowance_paise, false)} / {activeTeen.allowance_cadence} ·
              Approval needed above {formatPaise(activeTeen.approval_threshold_paise, false)} ·
              Blocked: {activeTeen.blocked_categories.join(', ') || 'None'}
            </p>
          </div>

          <div className="fn-panel rounded-xl p-5 space-y-1.5">
            <p className="text-xs text-amber-400 font-medium inline-flex items-center gap-1.5">
              <Flame className="w-4 h-4" aria-hidden="true" />
              Saving Streak
            </p>
            <p className="text-3xl font-mono tabular-nums font-semibold text-slate-50">
              {activeTeen.saving_streak_days} Days
            </p>
            <p className="text-xs text-slate-400">Under daily budget cap without override</p>
          </div>

          <div className="fn-panel rounded-xl p-5 space-y-1.5">
            <p className="text-xs text-emerald-400 font-medium inline-flex items-center gap-1.5">
              <Award className="w-4 h-4" aria-hidden="true" />
              Earned Badges
            </p>
            <p className="text-3xl font-mono tabular-nums font-semibold text-slate-50">
              {activeTeen.badges.filter((b) => b.earned).length} / {activeTeen.badges.length}
            </p>
            <p className="text-xs text-slate-400">Financial literacy milestones</p>
          </div>
        </section>
      )}

      {/* Make a Purchase + Goals & Badges */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <PanelFrame
          title="Make a Purchase (POST /transactions)"
          subtitle="Backend decides Posted, Waiting for Approval, or Rejected; idempotency_key is reused on retry"
          className="xl:col-span-5"
        >
          <div className="space-y-4">
            {/* Quick scenario buttons for demo speed */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => applyPreset('allow')}
                className="px-2.5 py-1.5 rounded-md text-xs bg-emerald-500/10 text-emerald-300 border border-emerald-400/30 hover:bg-emerald-500/20 cursor-pointer"
              >
                ₹450 Book (Auto-Post)
              </button>
              <button
                type="button"
                onClick={() => applyPreset('approval')}
                className="px-2.5 py-1.5 rounded-md text-xs bg-amber-500/10 text-amber-300 border border-amber-400/30 hover:bg-amber-500/20 cursor-pointer"
              >
                ₹2,200 Electronics (Hold)
              </button>
              <button
                type="button"
                onClick={() => applyPreset('reject')}
                className="px-2.5 py-1.5 rounded-md text-xs bg-rose-500/10 text-rose-300 border border-rose-400/30 hover:bg-rose-500/20 cursor-pointer"
              >
                ₹800 Steam (Blocked)
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmitPurchase(e, false)} className="space-y-3 text-sm">
              <div>
                <label htmlFor="teen-merchant" className="block text-xs text-slate-400 mb-1">
                  Merchant Name
                </label>
                <input
                  id="teen-merchant"
                  type="text"
                  value={merchant}
                  onChange={(e) => {
                    setMerchant(e.target.value);
                    setIdempotencyKey(generateIdempotencyKey('teen_buy'));
                  }}
                  className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-sm text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="teen-amount" className="block text-xs text-slate-400 mb-1">
                    Amount (₹ INR)
                  </label>
                  <input
                    id="teen-amount"
                    type="number"
                    min="1"
                    step="0.01"
                    value={amountRupees}
                    onChange={(e) => {
                      setAmountRupees(e.target.value);
                      setIdempotencyKey(generateIdempotencyKey('teen_buy'));
                    }}
                    className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 font-mono text-sm text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="teen-desc" className="block text-xs text-slate-400 mb-1">
                    Description
                  </label>
                  <input
                    id="teen-desc"
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-sm text-slate-100"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-400 font-mono bg-[#0B1120] px-3 py-2 rounded-lg border border-slate-800">
                <span className="truncate">idempotency_key: {idempotencyKey}</span>
                <button
                  type="button"
                  onClick={() => {
                    setIdempotencyKey(generateIdempotencyKey('teen_buy'));
                    setLastResult(null);
                  }}
                  className="text-sky-400 hover:text-sky-300 shrink-0 ml-2 cursor-pointer"
                >
                  New Key
                </button>
              </div>

              {formError && (
                <p role="alert" className="text-xs text-rose-400">
                  {formError}
                </p>
              )}

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-sky-500 text-slate-950 hover:bg-sky-400 disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  {submitting ? 'Submitting...' : 'Submit Purchase'}
                </button>
                {lastResult && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={(e) => void handleSubmitPurchase(e as unknown as FormEvent, true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-medium bg-slate-800 text-slate-200 border border-slate-700 hover:border-sky-400/50 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    Retry Same Key
                  </button>
                )}
              </div>
            </form>

            {/* Authoritative Backend Payment Decision Banner */}
            {lastResult && (
              <div
                data-testid="teen-purchase-result"
                role="status"
                className={`p-4 rounded-xl border space-y-1 text-xs ${
                  lastResult.status === 'posted'
                    ? 'bg-emerald-500/10 border-emerald-400/40 text-emerald-200'
                    : lastResult.status === 'held'
                      ? 'bg-amber-500/10 border-amber-400/40 text-amber-200'
                      : 'bg-rose-500/10 border-rose-500/45 text-rose-200'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-semibold">
                  {lastResult.status === 'posted' && (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                      <span>Purchase Posted to Ledger</span>
                    </>
                  )}
                  {lastResult.status === 'held' && (
                    <>
                      <Clock className="w-4 h-4 text-amber-400" aria-hidden="true" />
                      <span>Waiting for Parent Approval</span>
                    </>
                  )}
                  {lastResult.status === 'failed' && (
                    <>
                      <XCircle className="w-4 h-4 text-rose-400" aria-hidden="true" />
                      <span>Purchase Rejected</span>
                    </>
                  )}
                </div>
                {lastResult.reason && <p>{lastResult.reason}</p>}
                <p className="font-mono opacity-80">
                  request_event_id: {lastResult.request_event_id}
                  {lastResult.approval_id ? ` · approval_id: ${lastResult.approval_id}` : ''}
                  {lastResult.idempotent_replay ? ' · Idempotent replay (no duplicate recorded)' : ''}
                </p>
              </div>
            )}
          </div>
        </PanelFrame>

        {/* Goals, Streaks, Badges & Recent Teen Transactions */}
        <div className="xl:col-span-7 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <PanelFrame
              title="Savings Goals"
              subtitle="Track progress and move allowance toward targets"
              empty={teenGoals.length === 0}
              emptyTitle="No savings goals yet"
            >
              <div className="space-y-4">
                {teenGoals.map((g) => (
                  <div key={g.goal_id} className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-100">{g.name}</div>
                        <div className="text-xs text-slate-400">Target {g.target_date}</div>
                      </div>
                      <button
                        type="button"
                        disabled={g.saved_paise >= g.target_paise}
                        onClick={() =>
                          void contributeGoal(g.goal_id, {
                            amount_paise: 50000, // ₹500 from own wallet
                            source_account_id: activeTeenId,
                            idempotency_key: generateIdempotencyKey('teen_goal'),
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-400/35 hover:bg-emerald-500/25 disabled:opacity-40 cursor-pointer"
                      >
                        <PiggyBank className="w-3.5 h-3.5" aria-hidden="true" />
                        +₹500
                      </button>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-400"
                        style={{ width: `${g.progress_pct}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-xs font-mono tabular-nums text-slate-400">
                      <span>{formatPaise(g.saved_paise, false)} saved</span>
                      <span>
                        {g.progress_pct}% of {formatPaise(g.target_paise, false)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </PanelFrame>

            <PanelFrame
              title="Streaks & Achievement Badges"
              subtitle="Rewarding consistent saving and healthy spending habits"
              empty={!activeTeen || activeTeen.badges.length === 0}
            >
              <div className="space-y-3.5">
                {(activeTeen?.badges ?? []).map((badge) => (
                  <div key={badge.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-100 inline-flex items-center gap-1.5">
                        <Award
                          className={`w-3.5 h-3.5 ${
                            badge.earned ? 'text-amber-400' : 'text-slate-500'
                          }`}
                          aria-hidden="true"
                        />
                        {badge.label}
                      </span>
                      <span
                        className={`font-mono ${
                          badge.earned ? 'text-emerald-400 font-semibold' : 'text-slate-400'
                        }`}
                      >
                        {badge.earned ? 'Earned' : `${badge.progress_pct}%`}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">{badge.description}</p>
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          badge.earned ? 'bg-amber-400' : 'bg-sky-400'
                        }`}
                        style={{ width: `${badge.progress_pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </PanelFrame>
          </div>

          <PanelFrame
            title="Recent Wallet Activity"
            subtitle={`Ledger entries strictly for ${activeTeenId}`}
            empty={teenTxns.length === 0}
          >
            <div className="divide-y divide-slate-800/70 text-sm">
              {teenTxns.slice(0, 6).map((t) => (
                <div key={`${t.request_event_id}_${t.seq}`} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-medium text-slate-100 truncate">{t.merchant}</div>
                    <div className="text-xs text-slate-400">
                      {t.category} ·{' '}
                      <span
                        className={
                          t.status === 'posted'
                            ? 'text-emerald-400'
                            : t.status === 'held'
                              ? 'text-amber-400'
                              : 'text-rose-400'
                        }
                      >
                        {t.status === 'held' ? 'Waiting for Approval' : t.status}
                      </span>
                    </div>
                  </div>
                  <div className="font-mono tabular-nums font-semibold text-slate-100 shrink-0">
                    {formatSignedPaise(t.amount_paise, t.direction)}
                  </div>
                </div>
              ))}
            </div>
          </PanelFrame>
        </div>
      </div>

      {/* Transaction Network Graph (Owner only — teens see strictly own account) */}
      {isOwner && (
        <PanelFrame
          title="Transaction Network Graph"
          subtitle="Interactive account-to-counterparty topology highlighting flagged anomaly clusters"
          loading={loading && transactions.length === 0}
          empty={transactions.length === 0}
          error={error}
          onRetry={() => void refreshAllData()}
          action={
            <div className="flex items-center gap-1 bg-[#0B1120] p-1 rounded-lg border border-slate-800">
              <button
                type="button"
                onClick={() => setNetworkView('graph')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                  networkView === 'graph'
                    ? 'bg-sky-500/20 text-sky-300 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Network className="w-3.5 h-3.5" aria-hidden="true" />
                Network Graph
              </button>
              <button
                type="button"
                onClick={() => setNetworkView('flagged')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                  networkView === 'flagged'
                    ? 'bg-sky-500/20 text-sky-300 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <ListFilter className="w-3.5 h-3.5" aria-hidden="true" />
                Flagged List ({anomalies.length})
              </button>
            </div>
          }
        >
          {networkView === 'graph' ? (
            <EChartsView
              option={networkOption}
              height={390}
              ariaLabel="Force-directed transaction network graph connecting FinNexus accounts, merchants, and flagged anomaly nodes"
              testId="transaction-network-graph"
            />
          ) : (
            <div className="divide-y divide-slate-800/80">
              {anomalies.length === 0 ? (
                <p className="text-sm text-slate-400 py-6 text-center">No flagged transactions.</p>
              ) : (
                anomalies.map((a) => (
                  <div key={a.anomaly_id} className="py-3 flex items-center justify-between gap-4">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                        <ShieldAlert className="w-4 h-4 text-rose-400" aria-hidden="true" />
                        <span>{a.merchant}</span>
                        <span className="text-xs font-mono text-rose-400">
                          Score {Math.round(a.score * 100)}%
                        </span>
                      </div>
                      <p className="text-xs text-slate-400">{a.reason}</p>
                    </div>
                    <span className="font-mono tabular-nums font-semibold text-rose-400">
                      {formatPaise(a.amount_paise)}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </PanelFrame>
      )}
    </div>
  );
}
