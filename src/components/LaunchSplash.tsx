import { KallamoBrandLockup, KallamoContourBackdrop } from './KallamoLogo';

export function LaunchSplash({
  status = 'Loading workspace…',
  overlay = false,
  fading = false,
}: {
  status?: string;
  overlay?: boolean;
  fading?: boolean;
}) {
  return (
    <div
      data-launch-splash={overlay ? 'overlay' : 'inline'}
      className={
        (overlay
          ? 'fixed inset-0 z-50 transition-opacity duration-300 ' + (fading ? 'pointer-events-none opacity-0' : 'opacity-100')
          : 'relative min-h-0 flex-1') +
        ' flex flex-col items-center justify-center overflow-hidden bg-surface-canvas px-6 pt-[env(safe-area-inset-top)] pb-[max(2rem,env(safe-area-inset-bottom))] text-text-primary'
      }
    >
      <KallamoContourBackdrop />
      <div className="relative z-10 flex flex-col items-center">
        <KallamoBrandLockup size="lg" />
        {status && (
          <p
            role="status"
            aria-live="polite"
            className="mt-8 flex items-center gap-2 text-xs font-medium tracking-wide text-text-muted"
          >
            <span aria-hidden="true" className="size-1.5 rounded-full bg-accent/80 animate-pulse" />
            <span>{status}</span>
          </p>
        )}
      </div>
    </div>
  );
}
