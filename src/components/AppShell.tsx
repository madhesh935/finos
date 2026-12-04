import type { ComponentType, ReactNode } from 'react';
import {
  Activity,
  Briefcase,
  CheckCircle2,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  ShieldAlert,
  Sliders,
  Users,
  Wallet,
  Waves,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useFinNexusStore, type NavScreen } from '../store/useFinNexusStore';
import { DEMO_USERS } from '../lib/mockBackend';
import { USE_MOCKS } from '../lib/apiClient';

interface NavItem {
  id: NavScreen;
  label: string;
  shortLabel: string;
  icon: ComponentType<{ className?: string }>;
  ownerOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'command', label: 'Command Center', shortLabel: 'Command', icon: LayoutDashboard, ownerOnly: true },
  { id: 'family', label: 'Family Controls', shortLabel: 'Family', icon: Users, ownerOnly: true },
  { id: 'business', label: 'Business & Forecast', shortLabel: 'Business', icon: Briefcase, ownerOnly: true },
  { id: 'resilience', label: 'Resilience Theater', shortLabel: 'Resilience', icon: Activity, ownerOnly: true },
  { id: 'river', label: '3D Cash-Flow River', shortLabel: '3D River', icon: Waves, ownerOnly: true },
  { id: 'teen', label: 'Teen & Network', shortLabel: 'Teen', icon: Wallet },
];

export function AppShell({ children }: { children: ReactNode }) {
  const session = useFinNexusStore((s) => s.session);
  const activeScreen = useFinNexusStore((s) => s.activeScreen);
  const setActiveScreen = useFinNexusStore((s) => s.setActiveScreen);
  const wsStatus = useFinNexusStore((s) => s.wsStatus);
  const lastSeq = useFinNexusStore((s) => s.eventStream.lastSeq);
  const approvals = useFinNexusStore((s) => s.approvals);
  const anomalies = useFinNexusStore((s) => s.anomalies);
  const setDemoDrawerOpen = useFinNexusStore((s) => s.setDemoDrawerOpen);
  const demoDrawerOpen = useFinNexusStore((s) => s.demoDrawerOpen);
  const login = useFinNexusStore((s) => s.login);
  const logout = useFinNexusStore((s) => s.logout);
  const notices = useFinNexusStore((s) => s.notices);
  const dismissNotice = useFinNexusStore((s) => s.dismissNotice);

  const isOwner = session?.role === 'owner';
  const visibleNav = NAV_ITEMS.filter((item) => !item.ownerOnly || isOwner);
  const pendingApprovalCount = approvals.filter((a) => a.status === 'pending').length;

  const statusMeta = (() => {
    switch (wsStatus) {
      case 'connected':
        return {
          label: 'Connected',
          tone: 'text-emerald-400',
          icon: Wifi,
        };
      case 'healed':
        return {
          label: 'Healed',
          tone: 'text-emerald-300',
          icon: CheckCircle2,
        };
      case 'catching_up':
        return {
          label: 'Catching Up',
          tone: 'text-amber-400',
          icon: RefreshCw,
        };
      default:
        return {
          label: 'Disconnected',
          tone: 'text-rose-400',
          icon: WifiOff,
        };
    }
  })();

  const StatusIcon = statusMeta.icon;
  const currentNav = visibleNav.find((n) => n.id === activeScreen) ?? visibleNav[0];

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100 flex flex-col lg:flex-row">
      {/* Left Navigation Sidebar */}
      <aside className="w-full lg:w-64 shrink-0 bg-[#0C1220] border-b lg:border-b-0 lg:border-r border-slate-800/90 flex flex-col">
        <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-400/40 flex items-center justify-center text-sky-400 font-bold text-sm shrink-0">
              FN
            </div>
            <span className="text-base font-semibold tracking-tight text-slate-100 whitespace-nowrap">
              FinNexus OS
            </span>
          </div>
          <span className="lg:hidden text-xs font-mono tabular-nums text-slate-400">
            Seq {lastSeq}
          </span>
        </div>

        <nav
          aria-label="Primary navigation"
          className="px-3 py-3 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-x-visible"
        >
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveScreen(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-sky-500/15 text-sky-300 border border-sky-400/35'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'family' && pendingApprovalCount > 0 && (
                  <span className="font-mono tabular-nums text-xs text-amber-300 font-semibold">
                    {pendingApprovalCount}
                  </span>
                )}
                {item.id === 'command' && anomalies.length > 0 && (
                  <span className="font-mono tabular-nums text-xs text-rose-400 font-semibold">
                    {anomalies.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Quick User Switcher & Session Info (desktop sidebar footer) */}
        <div className="hidden lg:flex flex-col gap-3 mt-auto p-4 border-t border-slate-800/80">
          <div className="space-y-1.5">
            <label
              htmlFor="sidebar-user-switcher"
              className="block text-xs text-slate-400 font-medium"
            >
              Active Demo Role
            </label>
            <select
              id="sidebar-user-switcher"
              value={session?.user_id ?? 'user_owner'}
              onChange={(e) => void login(e.target.value as typeof DEMO_USERS[number]['user_id'])}
              className="w-full rounded-lg bg-[#111827] border border-slate-700/80 px-3 py-2 text-xs text-slate-100 focus:border-sky-400 cursor-pointer"
            >
              {DEMO_USERS.map((u) => (
                <option key={u.user_id} value={u.user_id}>
                  {u.display_name} ({u.role})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-mono">{USE_MOCKS ? 'Mock Ledger' : 'Live API'}</span>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Switch Screen
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar (strictly clean single row) */}
        <header className="sticky top-0 z-20 bg-[#090D16]/95 border-b border-slate-800/80 px-5 lg:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-lg lg:text-xl font-semibold text-slate-50 tracking-tight truncate">
              {currentNav?.label ?? 'FinNexus OS'}
            </h1>
            <span aria-hidden="true" className="text-slate-600 hidden sm:inline">
              ·
            </span>
            <span className="text-xs text-slate-400 hidden sm:inline truncate">
              {session?.display_name} ({session?.user_id})
            </span>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {/* Authentic WebSocket connection & seq telemetry */}
            <div
              className="flex items-center gap-2 text-xs font-mono tabular-nums"
              aria-live="polite"
              data-testid="ws-status-indicator"
            >
              <StatusIcon
                className={`w-4 h-4 ${statusMeta.tone} ${
                  wsStatus === 'catching_up' ? 'animate-spin' : ''
                }`}
                aria-hidden="true"
              />
              <span className={`font-medium ${statusMeta.tone}`}>{statusMeta.label}</span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="text-slate-300">Seq {lastSeq}</span>
            </div>

            {isOwner && (
              <button
                type="button"
                onClick={() => setDemoDrawerOpen(!demoDrawerOpen)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  demoDrawerOpen
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'bg-sky-500/15 text-sky-300 border border-sky-400/35 hover:bg-sky-500/25'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
                Demo Controls
              </button>
            )}

            <button
              type="button"
              onClick={logout}
              aria-label="Sign out"
              className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs text-slate-300 border border-slate-700 hover:border-slate-500 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Exit
            </button>
          </div>
        </header>

        {/* Live event notification stack */}
        {notices.length > 0 && (
          <div
            aria-live="polite"
            className="fixed bottom-5 right-5 z-40 flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)] pointer-events-none"
          >
            {notices.map((n) => {
              const toneBorder =
                n.tone === 'anomaly'
                  ? 'border-rose-500/50 bg-[#1A0E16]'
                  : n.tone === 'warning'
                    ? 'border-amber-400/50 bg-[#1B160C]'
                    : n.tone === 'inflow'
                      ? 'border-emerald-400/50 bg-[#0C1B16]'
                      : 'border-sky-400/40 bg-[#0F172A]';
              return (
                <div
                  key={n.id}
                  className={`pointer-events-auto rounded-lg border px-4 py-3 shadow-xl flex items-start justify-between gap-3 ${toneBorder}`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                      {n.tone === 'anomaly' && (
                        <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0" aria-hidden="true" />
                      )}
                      <span>{n.title}</span>
                    </div>
                    {n.detail && (
                      <p className="text-xs text-slate-300 mt-0.5 truncate">{n.detail}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => dismissNotice(n.id)}
                    aria-label={`Dismiss ${n.title}`}
                    className="text-slate-400 hover:text-slate-100 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <main className="flex-1 p-5 lg:p-8 max-w-[1800px] w-full mx-auto min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}
