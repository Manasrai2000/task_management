'use client';

import * as React from 'react';
import {
  Building2,
  ChevronDown,
  ChevronRight,
  Crown,
  User,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { OrgNode, OrgTier } from './org-tree-builder';

export type MindMapDirection = 'vertical' | 'horizontal';

interface ConnectorLine {
  id: string;
  parentId: string;
  childId: string;
  d: string;
}

interface OrgMindMapProps {
  root: OrgNode;
  direction: MindMapDirection;
  zoom: number;
  selectedId: string | null;
  highlightedIds: Set<string>;
  hasActiveSearch: boolean;
  collapsedIds: Set<string>;
  onToggleCollapse: (nodeId: string) => void;
  onSelectNode: (node: OrgNode) => void;
}

const TIER_STYLES: Record<
  OrgTier,
  {
    card: string;
    avatar: string;
    pill: string;
    accentDot: string;
  }
> = {
  company: {
    card: 'border-primary/30 bg-gradient-to-b from-[#f4f8ff] to-white shadow-xs dark:from-[#13203d] dark:to-card',
    avatar: 'bg-primary text-primary-foreground',
    pill: 'bg-primary/10 text-primary',
    accentDot: 'bg-primary',
  },
  head: {
    card: 'border-[#bfd4ff] bg-gradient-to-b from-[#f7faff] to-white shadow-2xs dark:border-blue-800/50 dark:from-[#121c33] dark:to-card',
    avatar: 'bg-[#e6efff] text-[#0158ff] dark:bg-blue-950 dark:text-blue-300',
    pill: 'bg-[#eff4ff] text-[#0158ff] dark:bg-blue-950/70 dark:text-blue-300',
    accentDot: 'bg-[#0158ff] dark:bg-blue-400',
  },
  manager: {
    card: 'border-[#bfe3dc] bg-gradient-to-b from-[#f4fbf9] to-white shadow-2xs dark:border-teal-800/50 dark:from-[#0f2422] dark:to-card',
    avatar: 'bg-[#e3f5f1] text-[#0f766e] dark:bg-teal-950 dark:text-teal-300',
    pill: 'bg-[#eaf7f4] text-[#0f766e] dark:bg-teal-950/70 dark:text-teal-300',
    accentDot: 'bg-[#14b8a6]',
  },
  member: {
    card: 'border-border bg-white shadow-2xs dark:bg-card',
    avatar: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    pill: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    accentDot: 'bg-slate-400',
  },
};

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function collectEdges(
  node: OrgNode,
  collapsedIds: Set<string>,
  edges: { parentId: string; childId: string }[] = [],
) {
  if (collapsedIds.has(node.id)) return edges;
  for (const child of node.children) {
    edges.push({ parentId: node.id, childId: child.id });
    collectEdges(child, collapsedIds, edges);
  }
  return edges;
}

export function OrgMindMap({
  root,
  direction,
  zoom,
  selectedId,
  highlightedIds,
  hasActiveSearch,
  collapsedIds,
  onToggleCollapse,
  onSelectNode,
}: OrgMindMapProps) {
  const canvasRef = React.useRef<HTMLDivElement>(null);
  const [lines, setLines] = React.useState<ConnectorLine[]>([]);
  const [svgSize, setSvgSize] = React.useState({ width: 0, height: 0 });
  const [hoveredId, setHoveredId] = React.useState<string | null>(null);

  const recomputeLines = React.useCallback(() => {
    const container = canvasRef.current;
    if (!container) return;

    const containerRect = container.getBoundingClientRect();
    const edges = collectEdges(root, collapsedIds);
    const nextLines: ConnectorLine[] = [];

    for (const edge of edges) {
      const parentEl = container.querySelector<HTMLElement>(
        `[data-node-id="${CSS.escape(edge.parentId)}"]`,
      );
      const childEl = container.querySelector<HTMLElement>(
        `[data-node-id="${CSS.escape(edge.childId)}"]`,
      );
      if (!parentEl || !childEl) continue;

      const pRect = parentEl.getBoundingClientRect();
      const cRect = childEl.getBoundingClientRect();

      if (direction === 'vertical') {
        const x1 = (pRect.left + pRect.width / 2 - containerRect.left) / zoom;
        const y1 = (pRect.bottom - containerRect.top) / zoom;
        const x2 = (cRect.left + cRect.width / 2 - containerRect.left) / zoom;
        const y2 = (cRect.top - containerRect.top) / zoom;
        const midY = (y1 + y2) / 2;
        nextLines.push({
          id: `${edge.parentId}->${edge.childId}`,
          parentId: edge.parentId,
          childId: edge.childId,
          d: `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`,
        });
      } else {
        const x1 = (pRect.right - containerRect.left) / zoom;
        const y1 = (pRect.top + pRect.height / 2 - containerRect.top) / zoom;
        const x2 = (cRect.left - containerRect.left) / zoom;
        const y2 = (cRect.top + cRect.height / 2 - containerRect.top) / zoom;
        const midX = (x1 + x2) / 2;
        nextLines.push({
          id: `${edge.parentId}->${edge.childId}`,
          parentId: edge.parentId,
          childId: edge.childId,
          d: `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`,
        });
      }
    }

    setSvgSize({
      width: container.scrollWidth,
      height: container.scrollHeight,
    });
    setLines(nextLines);
  }, [root, collapsedIds, direction, zoom]);

  React.useLayoutEffect(() => {
    recomputeLines();
    const container = canvasRef.current;
    if (!container) return;

    const observer = new ResizeObserver(() => {
      requestAnimationFrame(recomputeLines);
    });
    observer.observe(container);
    window.addEventListener('resize', recomputeLines);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', recomputeLines);
    };
  }, [recomputeLines]);

  function renderSubtree(node: OrgNode): React.ReactNode {
    const style = TIER_STYLES[node.tier];
    const isCollapsed = collapsedIds.has(node.id);
    const hasChildren = node.children.length > 0;
    const isSelected = selectedId === node.id;
    const dimmed = hasActiveSearch && !highlightedIds.has(node.id);
    const isInactive = node.status === 'INACTIVE';

    return (
      <div
        key={node.id}
        className={cn(
          'flex items-center',
          direction === 'vertical' ? 'flex-col gap-9' : 'flex-row gap-11',
        )}
      >
        <div
          data-node-id={node.id}
          onClick={() => onSelectNode(node)}
          onMouseEnter={() => setHoveredId(node.id)}
          onMouseLeave={() => setHoveredId(null)}
          className={cn(
            'group relative z-10 w-[196px] cursor-pointer rounded-[var(--ds-radius-lg)] border px-2.5 py-2 transition-all duration-150 active:scale-[0.98]',
            style.card,
            isSelected && 'ring-2 ring-primary/35 border-primary',
            !isSelected && 'hover:border-primary/50 hover:shadow-sm',
            dimmed && 'opacity-30',
            isInactive && 'border-dashed opacity-70',
          )}
        >
          <div className="flex items-start gap-2">
            <div
              className={cn(
                'flex size-7 shrink-0 items-center justify-center rounded-[var(--ds-radius)] text-[10px] font-semibold',
                style.avatar,
              )}
            >
              {node.tier === 'company' ? (
                <Building2 className="size-3.5" />
              ) : node.tier === 'head' ? (
                <Crown className="size-3.5" />
              ) : node.tier === 'manager' ? (
                <Users className="size-3.5" />
              ) : (
                getInitials(node.title) || <User className="size-3.5" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1">
                <p className="truncate text-xs font-semibold text-foreground">
                  {node.title}
                </p>
                <span
                  className={cn(
                    'size-1.5 shrink-0 rounded-full',
                    isInactive ? 'bg-slate-300' : style.accentDot,
                  )}
                  title={node.status}
                />
              </div>

              <p className="truncate text-[11px] font-medium text-muted-foreground">
                {node.subtitle || (node.tier === 'head' ? 'Company Head' : 'No designation')}
              </p>
            </div>
          </div>

          <div className="mt-1.5 flex items-center justify-between gap-1">
            <span
              className={cn(
                'inline-flex items-center rounded-[var(--ds-radius-badge)] px-1.5 py-0 text-[10px] font-medium leading-4',
                style.pill,
              )}
            >
              {node.roleLabel}
            </span>

            {hasChildren && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleCollapse(node.id);
                }}
                aria-label={isCollapsed ? 'Expand team' : 'Collapse team'}
                className="inline-flex h-4 items-center gap-0.5 rounded-[var(--ds-radius-sm)] border border-border bg-card px-1 text-[10px] font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
              >
                <span>{node.totalSubtreeCount}</span>
                {isCollapsed ? (
                  <ChevronRight className="size-2.5" />
                ) : (
                  <ChevronDown className="size-2.5" />
                )}
              </button>
            )}
          </div>
        </div>

        {hasChildren && !isCollapsed && (
          <div
            className={cn(
              'flex',
              direction === 'vertical'
                ? 'flex-row items-start justify-center gap-4'
                : 'flex-col items-start justify-center gap-3',
            )}
          >
            {node.children.map((child) => renderSubtree(child))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className="relative min-h-[460px] w-full overflow-auto rounded-[var(--ds-radius-lg)] border border-border bg-[#fbfcfe] dark:bg-background"
      style={{
        backgroundImage: 'radial-gradient(#dbe3ef 1px, transparent 1px)',
        backgroundSize: '18px 18px',
      }}
    >
      <div className="inline-flex min-w-full justify-center p-7">
        <div
          ref={canvasRef}
          className="relative inline-block origin-top-left transition-transform duration-150"
          style={{
            transform: `scale(${zoom})`,
          }}
        >
          <svg
            width={svgSize.width}
            height={svgSize.height}
            className="pointer-events-none absolute inset-0 z-0 overflow-visible"
          >
            {lines.map((line) => {
              const activeEdge =
                hoveredId === line.parentId ||
                hoveredId === line.childId ||
                selectedId === line.parentId ||
                selectedId === line.childId;

              return (
                <path
                  key={line.id}
                  d={line.d}
                  fill="none"
                  stroke={activeEdge ? '#0158ff' : '#cbd5e1'}
                  strokeWidth={activeEdge ? 1.8 : 1.35}
                  strokeLinecap="round"
                  className="transition-colors duration-150"
                />
              );
            })}
          </svg>

          {renderSubtree(root)}
        </div>
      </div>
    </div>
  );
}
