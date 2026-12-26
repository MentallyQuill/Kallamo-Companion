import { Check } from 'lucide-react';
import { WORKSPACE_AREA_META, type WorkspaceAreaMeta } from '../../components/glyphs';
import { areaCapability } from './area';

export function AreaSwitcher({ active, onChange, capabilities }: { active: string; onChange: (area: string) => void; capabilities?: any }) {
  const primary = WORKSPACE_AREA_META.filter(item => item.group === 'primary');
  const settings = WORKSPACE_AREA_META.filter(item => item.group === 'settings');

  const renderRow = (item: WorkspaceAreaMeta) => {
    const Icon = item.icon;
    const isActive = active === item.id;
    const cap = capabilities?.areas?.[item.id] || areaCapability(item.id);
    return (
      <button
        key={item.id}
        type="button"
        aria-pressed={isActive}
        disabled={cap === 'unsupported'}
        onClick={() => onChange(item.id)}
        className={`flex min-h-11 w-full items-center gap-3 rounded-control px-2.5 py-2 text-left text-sm font-semibold transition-colors disabled:opacity-40 ${
          isActive
            ? 'bg-accent text-on-accent shadow-raised'
            : 'text-text-secondary hover:bg-tint/5 hover:text-text-primary'
        }`}
      >
        <span
          aria-hidden="true"
          className={`grid size-8 shrink-0 place-items-center rounded-lg ${
            isActive
              ? 'bg-on-accent/12 text-on-accent'
              : 'border border-border-subtle bg-surface-input text-text-muted'
          }`}
        >
          <Icon size={17} />
        </span>
        <span className="min-w-0 flex-1 truncate">{item.label}</span>
        {cap === 'shell' && (
          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[0.625rem] font-medium ${isActive ? 'bg-on-accent/15 text-on-accent' : 'bg-surface-input text-text-muted'}`}>
            Desktop
          </span>
        )}
        {isActive && cap !== 'shell' && <Check size={16} aria-hidden="true" className="shrink-0" />}
      </button>
    );
  };

  return (
    <nav aria-label="Workspace areas" className="flex flex-col gap-0.5">
      {primary.map(renderRow)}
      {settings.length > 0 && (
        <>
          <div className="my-1.5 border-t border-border-subtle" role="separator" />
          {settings.map(renderRow)}
        </>
      )}
    </nav>
  );
}
