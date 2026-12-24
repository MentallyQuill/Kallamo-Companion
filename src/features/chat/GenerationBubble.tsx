export function GenerationBubble({ streaming }: { streaming: any }) {
  if (!streaming) return null;
  const step = streaming.progress?.step ? ` · step ${streaming.progress.step}` : '';
  return (
    <div aria-live="polite" className="flex flex-col gap-2 text-sm text-accent">
      <span>{streaming.progress?.status || 'Writing reply'}{step}</span>
      {streaming.reasoning && <div className="max-h-48 overflow-y-auto border-b border-tint/10 pb-2 text-xs italic text-text-muted">{streaming.reasoning}</div>}
      {streaming.content && <div className="max-w-[90%] whitespace-pre-wrap rounded-surface border border-border-default bg-surface-panel p-4 text-text-secondary">{streaming.content}<span aria-hidden="true">▍</span></div>}
    </div>
  );
}
