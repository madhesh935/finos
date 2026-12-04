import {
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  SkipForward,
  Square,
  X,
  ZapOff,
} from 'lucide-react';
import { useFinNexusStore } from '../store/useFinNexusStore';

export function DemoControlDrawer() {
  const open = useFinNexusStore((s) => s.demoDrawerOpen);
  const setOpen = useFinNexusStore((s) => s.setDemoDrawerOpen);
  const simulatorRunning = useFinNexusStore((s) => s.simulatorRunning);
  const simulatedPanelState = useFinNexusStore((s) => s.simulatedPanelState);
  const setSimulatedPanelState = useFinNexusStore((s) => s.setSimulatedPanelState);
  const lastSeq = useFinNexusStore((s) => s.eventStream.lastSeq);

  const startSimulator = useFinNexusStore((s) => s.startSimulator);
  const stopSimulator = useFinNexusStore((s) => s.stopSimulator);
  const stepSimulator = useFinNexusStore((s) => s.stepSimulator);
  const triggerAnomaly = useFinNexusStore((s) => s.triggerAnomaly);
  const triggerPaymentFailure = useFinNexusStore((s) => s.triggerPaymentFailure);
  const runReplay = useFinNexusStore((s) => s.runReplay);
  const simulateDisconnectAndHeal = useFinNexusStore((s) => s.simulateDisconnectAndHeal);
  const resetSandbox = useFinNexusStore((s) => s.resetSandbox);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50" role="dialog" aria-label="Demo Control Panel">
      <div className="w-full max-w-sm bg-[#0D1424] border-l border-slate-800 h-full flex flex-col shadow-2xl">
        <header className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-100">Demo Control Panel</h2>
            <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
              /demo endpoints · Seq {lastSeq}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close demo control panel"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Sandbox Transaction Simulator */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-300">Sandbox Simulator</h3>
              <span
                className={`text-xs font-mono ${
                  simulatorRunning ? 'text-emerald-400' : 'text-slate-500'
                }`}
              >
                {simulatorRunning ? 'Streaming' : 'Paused'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {!simulatorRunning ? (
                <button
                  type="button"
                  onClick={() => void startSimulator()}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-400/40 hover:bg-emerald-500/25 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  Start Stream
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void stopSimulator()}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-semibold bg-amber-500/15 text-amber-300 border border-amber-400/40 hover:bg-amber-500/25 cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5" aria-hidden="true" />
                  Stop Stream
                </button>
              )}
              <button
                type="button"
                onClick={() => void stepSimulator()}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-semibold bg-sky-500/15 text-sky-300 border border-sky-400/40 hover:bg-sky-500/25 cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
                Send One Txn
              </button>
            </div>
          </div>

          {/* Demo Fault & Anomaly Triggers */}
          <div className="space-y-2.5 pt-4 border-t border-slate-800">
            <h3 className="text-xs font-semibold text-slate-300">Event Injectors</h3>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => void triggerAnomaly()}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs font-medium bg-rose-500/15 text-rose-200 border border-rose-500/35 hover:bg-rose-500/25 cursor-pointer"
              >
                <span>Trigger Near-Duplicate Anomaly</span>
                <ShieldAlert className="w-4 h-4 text-rose-400" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => void triggerPaymentFailure()}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs font-medium bg-amber-500/15 text-amber-200 border border-amber-400/35 hover:bg-amber-500/25 cursor-pointer"
              >
                <span>Inject Mid-Flight Payment Failure</span>
                <ZapOff className="w-4 h-4 text-amber-400" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={simulateDisconnectAndHeal}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs font-medium bg-slate-800 text-slate-200 border border-slate-700 hover:border-sky-400/50 cursor-pointer"
              >
                <span>Simulate Disconnect &amp; Catch-Up</span>
                <RefreshCw className="w-4 h-4 text-sky-400" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => void runReplay()}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs font-medium bg-slate-800 text-slate-200 border border-slate-700 hover:border-emerald-400/50 cursor-pointer"
              >
                <span>Run Ledger Replay Verification</span>
                <RotateCcw className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Panel State QA Toggle */}
          <div className="space-y-2.5 pt-4 border-t border-slate-800">
            <h3 className="text-xs font-semibold text-slate-300">Panel State Preview</h3>
            <p className="text-xs text-slate-400">
              Preview loading, empty, and error states across every dashboard panel.
            </p>
            <div className="grid grid-cols-4 gap-1 bg-[#090D16] p-1 rounded-lg border border-slate-800">
              {(['normal', 'loading', 'empty', 'error'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSimulatedPanelState(mode)}
                  className={`py-1.5 text-xs rounded-md capitalize cursor-pointer ${
                    simulatedPanelState === mode
                      ? 'bg-sky-500/20 text-sky-300 font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
        </div>

        <footer className="p-4 border-t border-slate-800">
          <button
            type="button"
            onClick={() => void resetSandbox()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-slate-800 text-slate-200 border border-slate-700 hover:border-rose-400/50 hover:text-rose-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset Sandbox to Seed 42
          </button>
        </footer>
      </div>
    </div>
  );
}
