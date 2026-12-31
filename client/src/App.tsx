import { useEffect } from 'react';
import { BrowserRouter, Link, NavLink, Outlet, Route, Routes } from 'react-router';
import { Button } from './components/ui/Button.tsx';
import { Notice } from './components/ui/Notice.tsx';
import { ToastProvider, useToast } from './components/ui/Toast.tsx';
import { RouletteProvider, useRoulette } from './hooks/useRoulette.tsx';
import { useConfig } from './hooks/useConfig.ts';
import { RecordsPage } from './pages/RecordsPage.tsx';
import { RoulettePage } from './pages/RoulettePage.tsx';
import { TeamPage } from './pages/TeamPage.tsx';

export function App() {
  const config = useConfig();
  if (config.isPending) return <div className="min-h-dvh bg-burgundy" role="status" aria-label="Loading" />;
  if (config.isError) {
    return (
      <main className="grid min-h-dvh place-items-center">
        <Notice alert title="The server is not answering" action={<Button onClick={() => void config.refetch()} busy={config.isFetching}>Try again</Button>}>{config.error.message}</Notice>
      </main>
    );
  }
  return (
    <BrowserRouter>
      <ToastProvider>
        <RouletteProvider>
          <Routes>
            <Route element={<Shell />}>
              <Route index element={<RoulettePage />} />
              <Route path="team" element={<TeamPage />} />
              <Route path="records" element={<RecordsPage />} />
              <Route path="*" element={<Notice title="That page does not exist" action={<Link to="/" className="font-semibold text-burgundy underline underline-offset-4">Go to the roulette</Link>} />} />
            </Route>
          </Routes>
        </RouletteProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

const LINKS = [['/', 'Roulette'], ['/team', 'Team'], ['/records', 'Records']] as const;

function Shell() {
  const toast = useToast();
  const { confirmed, dismissConfirmed } = useRoulette();

  // Announced here so the message appears even if the administrator has moved to another page.
  useEffect(() => {
    if (!confirmed) return;
    toast(<>{confirmed.candidateName}'s interview is saved. <Link to="/records" className="font-semibold text-burgundy underline underline-offset-4">View records</Link></>);
    dismissConfirmed();
  }, [confirmed, toast, dismissConfirmed]);

  return (
    <>
      <header className="flex h-[68px] items-center justify-between gap-3 border-b border-line bg-ivory px-4 max-[380px]:gap-1 max-[380px]:px-3 sm:px-8">
        <Link to="/" className="font-display text-[1.45rem] font-bold tracking-[0.14em] text-burgundy max-sm:text-lg max-sm:tracking-[0.06em] max-[380px]:text-base max-[380px]:tracking-normal">VOLTARE</Link>
        <nav aria-label="Main" className="flex h-full items-stretch sm:gap-4">
          {LINKS.map(([to, label]) => (
            <NavLink key={to} to={to} end className="flex items-center border-y-3 border-transparent px-2.5 text-[15px] font-medium max-[380px]:px-1 max-[380px]:text-sm text-muted transition-colors hover:text-burgundy aria-[current=page]:border-b-burgundy aria-[current=page]:text-burgundy">
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main><Outlet /></main>
    </>
  );
}
