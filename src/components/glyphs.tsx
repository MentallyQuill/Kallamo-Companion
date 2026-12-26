import { Drama, Folder, SlidersHorizontal } from 'lucide-react';
import type { ComponentType, SVGProps } from 'react';

type GlyphProps = SVGProps<SVGSVGElement> & { size?: number; strokeWidth?: number };

function makeGlyph(name: string, body: React.ReactNode): ComponentType<GlyphProps> {
  const Glyph = ({ size = 24, strokeWidth = 2, className = '', ...rest }: GlyphProps) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`kg kg-${name} ${className}`}
      {...rest}
    >
      {body}
    </svg>
  );
  Glyph.displayName = `Glyph(${name})`;
  return Glyph;
}

export const WorkspaceGlyph = makeGlyph('workspace', (
  <path d="M12 4C17 4 20.6 6.9 20.6 10.6C20.6 14.3 17 17.2 12 17.2C11 17.2 10 17.1 9.1 16.8C7.8 18.3 6 19.3 4 19.6C5 18.4 5.6 17.2 5.7 15.8C4.2 14.5 3.4 12.6 3.4 10.6C3.4 6.9 7 4 12 4Z" />
));

export const WritingGlyph = makeGlyph('writing', (
  <>
    <path d="M20.5 3.5C13.2 3.5 7.4 8.6 6.6 15.6L6.4 17.6L8.4 17.4C15.4 16.6 20.5 10.8 20.5 3.5Z" />
    <path d="M3.5 20.5L13.5 10.5" />
  </>
));

export const WorldbuildGlyph = makeGlyph('worldbuild', (
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 3C9.4 5.6 8.2 8.6 8.2 12C8.2 15.4 9.4 18.4 12 21" />
    <path d="M12 3C14.6 5.6 15.8 8.6 15.8 12C15.8 15.4 14.6 18.4 12 21" />
    <path d="M3.4 12.8C8.8 11.4 15.2 11.4 20.6 12.8" />
  </>
));

export const MemoryGlyph = makeGlyph('memory', (
  <>
    <path d="M8.5 3H15.5" />
    <path d="M6 6.5H18" />
    <path d="M6.5 10H17.5C18.9 10 20 11.1 20 12.5V18.5C20 19.9 18.9 21 17.5 21H6.5C5.1 21 4 19.9 4 18.5V12.5C4 11.1 5.1 10 6.5 10Z" />
    <path d="M14 10V15L15.75 13.8L17.5 15V10" />
  </>
));

export interface WorkspaceAreaMeta {
  id: string;
  label: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  group: 'primary' | 'settings';
}

export const WORKSPACE_AREA_META: WorkspaceAreaMeta[] = [
  { id: 'chat', label: 'Chat', icon: WorkspaceGlyph, group: 'primary' },
  { id: 'roleplay', label: 'Roleplay', icon: Drama, group: 'primary' },
  { id: 'writing', label: 'Writing', icon: WritingGlyph, group: 'primary' },
  { id: 'worldbuild', label: 'Worldbuild', icon: WorldbuildGlyph, group: 'primary' },
  { id: 'memory', label: 'Memory', icon: MemoryGlyph, group: 'primary' },
  { id: 'files', label: 'Files', icon: Folder, group: 'primary' },
  { id: 'configuration', label: 'Configuration', icon: SlidersHorizontal, group: 'settings' },
];

export function areaMetaFor(area: string): WorkspaceAreaMeta {
  return WORKSPACE_AREA_META.find(item => item.id === area) || WORKSPACE_AREA_META[0];
}
