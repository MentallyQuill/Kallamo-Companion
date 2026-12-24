import { areaCapability } from './area';

const AREAS = ['chat', 'roleplay', 'writing', 'worldbuild', 'memory', 'files', 'configuration'];

export function AreaSwitcher({ active, onChange }: { active: string; onChange: (area: string) => void }) {
  return (
    <nav aria-label="Workspace areas" className="flex gap-1 overflow-x-auto rounded-lg border border-border-subtle bg-surface-input p-1">
      {AREAS.map(area => <button key={area} type="button" aria-current={active === area ? 'page' : undefined} onClick={() => onChange(area)} className={`shrink-0 rounded-md px-3 py-2 text-xs font-semibold capitalize ${active === area ? 'bg-accent text-on-accent' : 'text-text-muted'}`}>
        {area}{areaCapability(area) === 'shell' && <span className="ml-1 text-[0.625rem]">·</span>}
      </button>)}
    </nav>
  );
}
