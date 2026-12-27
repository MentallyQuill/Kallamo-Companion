import { RotateCcw } from 'lucide-react';
import { MessageMarkdown } from './MessageMarkdown';

export function GenerationBubble({ streaming, onRetry, canRetry = false }: { streaming: any; onRetry?: () => void; canRetry?: boolean }) {
  if (!streaming) return null;
  const isTerminalError = streaming.state === 'failed' || streaming.state === 'cancelled' || Boolean(streaming.error);
  const stepNumber = streaming.progress?.step;
  const totalSteps = streaming.progress?.totalSteps;
  const step = totalSteps > 1 && stepNumber
    ? ` (step ${stepNumber} of ${totalSteps})`
    : stepNumber > 1
      ? ` (step ${stepNumber})`
      : '';
  return (
    <div data-generation-bubble="true" className="flex flex-col gap-2 text-sm text-accent">
      {!isTerminalError && <span aria-live="polite">{streaming.progress?.status || 'Writing reply'}{step}</span>}
      {streaming.error && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-control bg-status-danger/10 p-2 text-status-danger">
        <p className="min-w-0 flex-1">{streaming.error.message || streaming.error.errorMessage || 'Generation needs attention.'}</p>
        {onRetry && canRetry && <button type="button" onClick={onRetry} className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-control border border-status-danger/30 bg-status-danger/15 px-3 py-1 text-xs font-medium text-status-danger hover:bg-status-danger/25"><RotateCcw size={14} />Retry</button>}
      </div>}
      {streaming.reasoning && <div className="max-h-48 overflow-y-auto whitespace-pre-wrap border-b border-tint/10 pb-2 text-xs italic text-text-muted">{streaming.reasoning}</div>}
      {streaming.content && <MessageMarkdown content={streaming.content} />}
    </div>
  );
}
