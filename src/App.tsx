import { useRoute, go } from './lib/router';
import { Home } from './pages/Home';
import { DrillPage } from './pages/DrillPage';
import { TestPage } from './pages/TestPage';
import { StatsPage } from './pages/StatsPage';
import { Notes } from './pages/Notes';
import { FacesPage } from './pages/FacesPage';
import { InterviewPage } from './pages/InterviewPage';

const NAV = [
  ['', 'Home'],
  ['drill', 'Drill'],
  ['test', 'Test mode'],
  ['interview', 'Video interview'],
  ['stats', 'Stats'],
  ['notes', 'Notes'],
] as const;

export function App() {
  const route = useRoute();
  const top = route[0] ?? '';
  // Test mode hides the nav once a battery is under way (TestPage sets this class on <body>).
  return (
    <div className="app">
      <header className="topbar">
        <button className="brand" onClick={() => go('')}>
          Aptitude Gym
        </button>
        <nav>
          {NAV.map(([path, label]) => (
            <a key={path} href={`#/${path}`} className={top === path ? 'active' : ''}>
              {label}
            </a>
          ))}
        </nav>
      </header>
      <main>
        {top === '' && <Home />}
        {top === 'drill' && <DrillPage gameId={route[1]} />}
        {top === 'test' && <TestPage key={route[1]} pick={route[1]} />}
        {top === 'interview' && <InterviewPage key={route[1]} pick={route[1]} />}
        {top === 'stats' && <StatsPage />}
        {top === 'notes' && <Notes />}
        {top === 'faces' && <FacesPage />}
      </main>
    </div>
  );
}
