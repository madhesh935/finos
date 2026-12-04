import { ArrowRight, ShieldCheck, User, Users } from 'lucide-react';
import { DEMO_USERS } from '../lib/mockBackend';
import { USE_MOCKS } from '../lib/apiClient';
import { useFinNexusStore } from '../store/useFinNexusStore';
import type { DemoUserId } from '../types/finnexus';

export function LoginScreen() {
  const login = useFinNexusStore((s) => s.login);
  const loading = useFinNexusStore((s) => s.loading);
  const error = useFinNexusStore((s) => s.error);

  const handleSelect = (userId: DemoUserId) => {
    void login(userId);
  };

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100 flex flex-col justify-between px-6 py-10 lg:px-14">
      <header className="max-w-6xl w-full mx-auto flex items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-sky-500/15 border border-sky-400/40 flex items-center justify-center text-sky-400 font-bold text-base">
            FN
          </div>
          <span className="text-xl font-semibold tracking-tight text-slate-100 whitespace-nowrap">
            FinNexus OS
          </span>
        </div>
        <div className="text-xs text-slate-400 font-mono tabular-nums">
          {USE_MOCKS ? 'Sandbox Fixtures Active · Seed 42' : 'Connected to FastAPI Backend'}
        </div>
      </header>

      <main className="max-w-6xl w-full mx-auto my-auto py-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-5 space-y-5">
          <p className="text-xs font-medium text-sky-400 tracking-wide">
            Unified Financial Command Center
          </p>
          <h1 className="text-3xl lg:text-5xl font-semibold tracking-tight text-slate-50 leading-tight [text-wrap:balance]">
            Personal, family and studio money on one live ledger.
          </h1>
          <p className="text-base text-slate-400 leading-relaxed max-w-lg">
            Choose a seeded role to enter FinNexus OS. The owner view unlocks real-time
            command analytics, family spend governance, cash-flow forecasting, and event
            replay resilience. Teen accounts are scoped strictly to their own wallet and goals.
          </p>

          <div className="pt-2 border-t border-slate-800/80 grid grid-cols-3 gap-4 text-xs text-slate-400">
            <div>
              <div className="font-mono tabular-nums text-slate-200 text-sm font-medium">
                Integer Paise
              </div>
              <div className="mt-0.5">Exact INR precision</div>
            </div>
            <div>
              <div className="font-mono tabular-nums text-slate-200 text-sm font-medium">
                Append-Only WAL
              </div>
              <div className="mt-0.5">Seq catch-up &amp; replay</div>
            </div>
            <div>
              <div className="font-mono tabular-nums text-slate-200 text-sm font-medium">
                100% Sandbox
              </div>
              <div className="mt-0.5">Zero external calls</div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-3">
          {error && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/35 text-sm text-rose-200"
            >
              {error}
            </div>
          )}

          <div className="space-y-4">
            {DEMO_USERS.filter((u) => u.role === 'owner').map((user) => (
              <button
                key={user.user_id}
                type="button"
                disabled={loading}
                onClick={() => handleSelect(user.user_id)}
                className="w-full fn-panel-interactive fn-glow-accent text-left rounded-xl p-5 flex flex-col justify-between gap-4 cursor-pointer disabled:opacity-60"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <ShieldCheck className="w-4 h-4 text-sky-400" aria-hidden="true" />
                      <span className="font-mono text-slate-300">{user.user_id}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-sky-400 font-medium">Owner (Parent + Business)</span>
                    </div>
                    <h2 className="text-lg font-semibold text-slate-100">{user.display_name}</h2>
                    <p className="text-sm text-slate-400 leading-snug">{user.subtitle}</p>
                  </div>
                  <span className="shrink-0 w-9 h-9 rounded-lg bg-slate-800/90 border border-slate-700/80 flex items-center justify-center text-sky-400">
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </span>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-800/80 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1.5 font-mono">
                    <Users className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                    {user.account_ids.length} visible accounts
                  </span>
                  <span className="text-sky-400 font-medium">Open Command Center</span>
                </div>
              </button>
            ))}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {DEMO_USERS.filter((u) => u.role === 'teen').map((user) => (
                <button
                  key={user.user_id}
                  type="button"
                  disabled={loading}
                  onClick={() => handleSelect(user.user_id)}
                  className="fn-panel-interactive text-left rounded-xl p-4 flex flex-col justify-between gap-4 cursor-pointer disabled:opacity-60"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
                        <User className="w-3.5 h-3.5" aria-hidden="true" />
                        Teen
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">{user.user_id}</span>
                    </div>
                    <h2 className="text-base font-semibold text-slate-100">{user.display_name}</h2>
                    <p className="text-xs text-slate-400 leading-relaxed">{user.subtitle}</p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-800/80 text-xs text-slate-400">
                    <span className="font-mono">1 account</span>
                    <span className="text-sky-400 font-medium inline-flex items-center gap-1">
                      Open
                      <ArrowRight className="w-3 h-3" aria-hidden="true" />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>

      <footer className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 pt-4 border-t border-slate-800/60">
        <span>FinNexus OS · Synthetic INR Sandbox</span>
        <span>Press Demo Controls inside any view to stream live events or test replay recovery</span>
      </footer>
    </div>
  );
}
