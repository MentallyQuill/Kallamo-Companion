import { LibraryBig, Settings } from 'lucide-react';
import { KallamoLogotype } from '../components/KallamoLogo';

const BAR_BUTTON = 'inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-xs font-medium transition-colors hover:bg-tint/10 hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 cursor-pointer';

/**
 * Official Kallamo desktop TitleBar (matching desktop `src/renderer/components/TitleBar.jsx`),
 * adapted for browser use without OS window buttons. Horizontally scrollable on narrow viewports
 * so Settings remains reachable even if Desktop mode is forced on a phone.
 */
export function DesktopTitleBar({
  onHome,
  onOpenLibrary,
  onSettings,
  libraryActive = false,
  settingsActive = false,
}: {
  onHome?: () => void;
  onOpenLibrary?: () => void;
  onSettings?: () => void;
  libraryActive?: boolean;
  settingsActive?: boolean;
}) {
  return (
    <header className="absolute inset-x-0 top-0 z-[60] h-10 w-full overflow-x-auto select-none">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-titlebar-shade via-titlebar-shade/30 via-70% to-transparent"
      />
      <div className="relative z-10 flex h-full min-w-max items-center justify-between gap-4 px-2 sm:w-full sm:min-w-0">
        {onHome ? (
          <button
            type="button"
            onClick={onHome}
            aria-label="Go to Dashboard"
            title="Go to Dashboard"
            className="group ml-2 flex shrink-0 items-center rounded-md py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          >
            <KallamoLogotype
              height={20}
              className="text-gray-300 transition-all duration-300 ease-out group-hover:-translate-y-[1px] group-hover:scale-[1.03] group-hover:text-text-primary"
            />
          </button>
        ) : (
          <div className="ml-2 flex shrink-0 items-center py-1">
            <KallamoLogotype height={20} className="text-gray-300" />
          </div>
        )}

        <div className="flex shrink-0 items-center gap-1 pr-2">
          {onOpenLibrary && (
            <button
              type="button"
              aria-current={libraryActive ? 'page' : undefined}
              onClick={onOpenLibrary}
              className={`${BAR_BUTTON} ${libraryActive ? 'bg-tint/[0.06] text-text-primary' : 'text-text-secondary'}`}
            >
              <LibraryBig aria-hidden="true" className={`h-3.5 w-3.5 ${libraryActive ? 'text-accent' : ''}`} />
              <span>Library</span>
            </button>
          )}
          {onSettings && (
            <button
              type="button"
              aria-label="Connection settings"
              aria-pressed={settingsActive || undefined}
              onClick={onSettings}
              className={`${BAR_BUTTON} ${settingsActive ? 'bg-tint/[0.06] text-text-primary' : 'text-text-secondary'}`}
            >
              <Settings aria-hidden="true" className={`h-3.5 w-3.5 ${settingsActive ? 'text-accent' : ''}`} />
              <span>Settings</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
