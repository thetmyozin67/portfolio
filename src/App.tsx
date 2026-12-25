/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PortfolioView } from './components/PortfolioView';
import { StudioDesk } from './components/StudioDesk';
import { auth, testConnection } from './lib/firebase';
import { subscribeToPortfolio } from './lib/portfolioService';
import { DEFAULT_PORTFOLIO_DATA, type PortfolioData } from './types/portfolio';

type ViewMode = 'portfolio' | 'desk';

function getViewFromHash(): ViewMode {
  return window.location.hash.toLowerCase() === '#desk' ? 'desk' : 'portfolio';
}

function AppShell() {
  const [view, setView] = useState<ViewMode>(getViewFromHash);
  const [portfolio, setPortfolio] = useState<PortfolioData>(DEFAULT_PORTFOLIO_DATA);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    void testConnection();
  }, []);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubAuth;
  }, []);

  useEffect(() => {
    const unsubPortfolio = subscribeToPortfolio((nextData) => {
      setPortfolio(nextData);
    });
    return unsubPortfolio;
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setView(getViewFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateToDesk = () => {
    window.location.hash = '#desk';
    setView('desk');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const navigateToSite = () => {
    if (window.location.hash) {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
    }
    setView('portfolio');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  if (view === 'desk') {
    return (
      <StudioDesk
        data={portfolio}
        user={user}
        authReady={authReady}
        onViewSite={navigateToSite}
      />
    );
  }

  return <PortfolioView data={portfolio} onOpenDesk={navigateToDesk} />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
