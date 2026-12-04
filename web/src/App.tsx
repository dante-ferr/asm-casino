import { useEffect, useState } from 'react';
import { hold, releaseAll, resetBoard, setMuted, unlockAudio, useSnapshot } from './sim/store';
import Casino from './ui/Casino';
import CodePanel from './ui/CodePanel';
import Schematic from './ui/Schematic';
import { STRINGS, type Lang } from './ui/i18n';

const HOTKEYS: Record<string, number> = { KeyA: 0, KeyB: 1, Space: 2, Enter: 2, NumpadEnter: 2 };

export default function App() {
  const snapshot = useSnapshot();
  const [view, setView] = useState<'casino' | 'circuit'>(() => (location.hash === '#circuit' ? 'circuit' : 'casino'));
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('lang') === 'pt' ? 'pt' : 'en'));
  const [showCode, setShowCode] = useState(false);
  const [sound, setSound] = useState(true);
  const t = STRINGS[lang];

  useEffect(() => {
    localStorage.setItem('lang', lang);
    document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';
  }, [lang]);
  useEffect(() => history.replaceState(null, '', view === 'circuit' ? '#circuit' : location.pathname), [view]);
  useEffect(() => setMuted(!sound), [sound]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'KeyM') return setSound((on) => !on);
      const key = HOTKEYS[e.code];
      if (key === undefined) return;
      // Space and Enter belong to whatever control has keyboard focus
      const onControl = e.target instanceof Element && e.target.closest('button, a, input, select, [role=button]');
      if (key === 2 && onControl) return;
      e.preventDefault();
      void unlockAudio();
      hold(key, e.code, true);
    };
    const up = (e: KeyboardEvent) => {
      const key = HOTKEYS[e.code];
      if (key !== undefined) hold(key, e.code, false);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', releaseAll);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', releaseAll);
    };
  }, []);

  // A mouse click should not leave focus behind, or Space would re-press that control
  const chip = { type: 'button' as const, className: 'chip', onMouseDown: (e: React.MouseEvent) => e.preventDefault() };

  return (
    <div className="mx-auto max-w-[1600px] px-3 pb-8 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3 py-3">
        <nav className="flex gap-2">
          <button {...chip} aria-pressed={view === 'casino'} onClick={() => setView('casino')}>{t.casino}</button>
          <button {...chip} aria-pressed={view === 'circuit'} onClick={() => setView('circuit')}>{t.circuit}</button>
          <button {...chip} aria-pressed={showCode} onClick={() => setShowCode((v) => !v)}>{t.code}</button>
        </nav>
        <div className="flex flex-wrap gap-2">
          <button {...chip} aria-pressed={sound} onClick={() => { setSound((v) => !v); if (!sound) setMuted(false); void unlockAudio(); }}>{t.sound}</button>
          <button {...chip} onClick={resetBoard}>{t.reset}</button>
          <button {...chip} onClick={() => setLang(lang === 'en' ? 'pt' : 'en')} aria-label={lang === 'en' ? 'Mudar para português' : 'Switch to English'}>
            {lang === 'en' ? 'PT' : 'EN'}
          </button>
          <a className="chip" href="./docs/">{t.docs}</a>
        </div>
      </header>

      {!snapshot && <p className="text-center">{t.loading}</p>}
      {snapshot && snapshot.speed < 0.95 && <p role="status" className="mb-3 text-center text-sm text-candy">{t.slow(Math.round(snapshot.speed * 100))}</p>}

      <main className={showCode ? 'grid items-start gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]' : view === 'circuit' ? 'mx-auto max-w-6xl' : ''}>
        {view === 'casino' ? <Casino snapshot={snapshot} t={t} /> : <Schematic snapshot={snapshot} lang={lang} t={t} />}
        {showCode && <CodePanel snapshot={snapshot} t={t} />}
      </main>
    </div>
  );
}
