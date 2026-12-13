import type { ReactNode } from 'react';
import { TopNav, type TopNavUser } from './TopNav';
import { MobileTabBar } from './MobileTabBar';
import { OfflineBanner } from './OfflineBanner';
import { VoiceAssistantWidget } from '../voice/VoiceAssistantWidget';

interface AppShellProps {
  children: ReactNode;
  user?: TopNavUser | null;
  onSignOut?: () => void;
}

export function AppShell({ children, user, onSignOut }: AppShellProps) {
  return (
    <div className="min-h-screen bg-bg text-text">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-on-accent"
      >
        Skip to content
      </a>
      <TopNav user={user} onSignOut={onSignOut} />
      <OfflineBanner />
      <main
        id="main-content"
        className="mx-auto w-full max-w-[1440px] px-4 pb-64 pt-6 md:px-12 md:pb-56 md:pt-8"
      >
        {children}
      </main>
      <MobileTabBar />
      <VoiceAssistantWidget />
    </div>
  );
}
