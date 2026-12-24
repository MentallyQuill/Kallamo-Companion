export function MessageList({ messages }: { messages: any[] }) {
  return (
    <div className="flex flex-col gap-5">
      {messages.map(message => (
        <article key={message.id} className={message.role === 'user' ? 'self-end text-right' : 'self-start'}>
          <div className="mb-1 text-xs font-semibold text-text-muted">{message.role === 'user' ? 'You' : message.aiName || 'Kallamo'}</div>
          <div className="whitespace-pre-wrap rounded-surface border border-border-default bg-surface-panel p-4 text-left text-text-secondary">{message.content}</div>
        </article>
      ))}
    </div>
  );
}
