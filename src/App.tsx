import { useEffect } from 'react';
import { useFinNexusStore } from './store/useFinNexusStore';
import { LoginScreen } from './components/LoginScreen';
import { AppShell } from './components/AppShell';
import { DemoControlDrawer } from './components/DemoControlDrawer';
import { CommandCenterScreen } from './components/screens/CommandCenterScreen';
import { FamilyScreen } from './components/screens/FamilyScreen';
import { BusinessScreen } from './components/screens/BusinessScreen';
import { ResilienceScreen } from './components/screens/ResilienceScreen';
import { CashFlowRiverScreen } from './components/screens/CashFlowRiverScreen';
import { TeenAndNetworkScreen } from './components/screens/TeenAndNetworkScreen';

export default function App() {
  const session = useFinNexusStore((s) => s.session);
  const activeScreen = useFinNexusStore((s) => s.activeScreen);
  const login = useFinNexusStore((s) => s.login);

  // Support ?autostart=1 to jump directly into user_owner Command Center for automated checks
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' && !useFinNexusStore.getState().session) {
      void login('user_owner');
    }
  }, [login]);

  if (!session) {
    return <LoginScreen />;
  }

  const renderScreen = () => {
    if (session.role === 'teen') {
      return <TeenAndNetworkScreen />;
    }
    switch (activeScreen) {
      case 'command':
        return <CommandCenterScreen />;
      case 'family':
        return <FamilyScreen />;
      case 'business':
        return <BusinessScreen />;
      case 'resilience':
        return <ResilienceScreen />;
      case 'river':
        return <CashFlowRiverScreen />;
      case 'teen':
        return <TeenAndNetworkScreen />;
      default:
        return <CommandCenterScreen />;
    }
  };

  return (
    <AppShell>
      {renderScreen()}
      <DemoControlDrawer />
    </AppShell>
  );
}
