'use client';

import * as React from 'react';
import { Copy, RotateCcw, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DESIGN_TOKEN_DEFINITIONS,
  DesignTokenDefinition,
  TokenCategory,
} from '@/config/design-system';
import { useDesignSystem } from '@/providers/design-system-provider';

const CATEGORY_META: { id: TokenCategory; title: string; subtitle: string }[] = [
  {
    id: 'colors',
    title: 'Colors',
    subtitle: 'Brand primary, surfaces, borders, text & semantic accents',
  },
  {
    id: 'typography',
    title: 'Typography & Fonts',
    subtitle: 'Global base scale, label size, control text & heading sizes',
  },
  {
    id: 'spacing',
    title: 'Paddings & Dimensions',
    subtitle: 'Card, table cell, page paddings, control heights & layout chrome',
  },
  {
    id: 'radius',
    title: 'Border Radius',
    subtitle: 'Rounding across buttons, inputs, cards, badges & app logo',
  },
];

function TokenRow({ def }: { def: DesignTokenDefinition }) {
  const { tokens, updateToken } = useDesignSystem();
  const value = tokens[def.key];

  return (
    <div className="flex flex-col gap-1 rounded-[var(--ds-radius)] border border-border/80 bg-background/50 px-2.5 py-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <Label htmlFor={`tok-${def.key}`} className="block truncate">
            {def.label}
          </Label>
          <span className="block truncate font-mono text-[10px] text-muted-foreground">
            {def.cssVar}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {def.inputType === 'color' && (
            <input
              type="color"
              aria-label={`${def.label} color picker`}
              value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : '#0158ff'}
              onChange={(e) => updateToken(def.key, e.target.value)}
              className="h-[var(--ds-h-btn)] w-7 cursor-pointer rounded-[var(--ds-radius-sm)] border border-input bg-card p-0.5"
            />
          )}
          <Input
            id={`tok-${def.key}`}
            value={value}
            onChange={(e) => updateToken(def.key, e.target.value)}
            className="w-24 font-mono text-[11px]"
          />
        </div>
      </div>
      <p className="text-[10px] text-muted-foreground">{def.description}</p>
    </div>
  );
}

export default function DesignSystemPage() {
  const { tokens, applyPreset, resetTokens, exportCssVariables } = useDesignSystem();
  const [activeCategory, setActiveCategory] = React.useState<TokenCategory | 'all'>('all');

  async function handleCopyCss() {
    try {
      await navigator.clipboard.writeText(exportCssVariables());
      toast.success('Copied CSS :root variables to clipboard');
    } catch {
      toast.error('Unable to copy CSS variables');
    }
  }

  async function handleCopyJson() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(tokens, null, 2));
      toast.success('Copied DESIGN_TOKENS JSON to clipboard');
    } catch {
      toast.error('Unable to copy JSON');
    }
  }

  const visibleCategories =
    activeCategory === 'all'
      ? CATEGORY_META
      : CATEGORY_META.filter((c) => c.id === activeCategory);

  return (
    <div className="space-y-[var(--ds-gap-section)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[length:var(--ds-font-size-title)] font-semibold tracking-tight">
            Design System & Tokens
          </h1>
          <p className="text-[length:var(--ds-font-size-xs)] text-muted-foreground">
            Single source of truth synced with{' '}
            <code className="font-mono text-foreground">src/config/design-system.ts</code> &amp;{' '}
            <code className="font-mono text-foreground">globals.css</code>. Changes apply live.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button variant="outline" onClick={() => applyPreset('ultraCompact')}>
            Ultra Compact (14px)
          </Button>
          <Button variant="outline" onClick={() => applyPreset('compact')}>
            Compact (15px)
          </Button>
          <Button variant="outline" onClick={() => applyPreset('comfortable')}>
            Comfortable (16px)
          </Button>
          <Button variant="outline" onClick={() => void handleCopyCss()}>
            <Copy className="size-3.5" />
            Copy CSS
          </Button>
          <Button variant="outline" onClick={() => void handleCopyJson()}>
            <Copy className="size-3.5" />
            Copy JSON
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              resetTokens();
              toast.success('Reset all design tokens to defaults');
            }}
          >
            <RotateCcw className="size-3.5" />
            Reset
          </Button>
        </div>
      </div>

      {/* Live Preview Strip */}
      <Card>
        <CardHeader className="border-b border-border">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-1.5">
                <Sparkles className="size-4 text-primary" />
                Live Component Preview
              </CardTitle>
              <CardDescription>
                Every control below reacts immediately to token edits.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <Badge variant="default">Primary</Badge>
              <Badge variant="success">Active</Badge>
              <Badge variant="warning">Pending</Badge>
              <Badge variant="destructive">Delayed</Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid gap-3 pt-3 md:grid-cols-2">
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm">Small</Button>
            <Button>Default CTA</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="secondary">Secondary</Button>
            <Input placeholder="Compact token input..." className="max-w-[180px]" />
          </div>

          <div className="overflow-hidden rounded-[var(--ds-radius)] border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Sample Task</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="font-medium">Design token sync</TableCell>
                  <TableCell>
                    <Badge variant="success">Completed</Badge>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-1">
        <Button
          size="sm"
          variant={activeCategory === 'all' ? 'default' : 'outline'}
          onClick={() => setActiveCategory('all')}
        >
          All Variables ({DESIGN_TOKEN_DEFINITIONS.length})
        </Button>
        {CATEGORY_META.map((cat) => (
          <Button
            key={cat.id}
            size="sm"
            variant={activeCategory === cat.id ? 'default' : 'outline'}
            onClick={() => setActiveCategory(cat.id)}
          >
            {cat.title}
          </Button>
        ))}
      </div>

      {/* Token Groups */}
      <div className="space-y-[var(--ds-gap-section)]">
        {visibleCategories.map((cat) => {
          const items = DESIGN_TOKEN_DEFINITIONS.filter((d) => d.category === cat.id);
          return (
            <Card key={cat.id}>
              <CardHeader className="border-b border-border">
                <CardTitle>{cat.title}</CardTitle>
                <CardDescription>{cat.subtitle}</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-2 pt-3 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((def) => (
                  <TokenRow key={def.key} def={def} />
                ))}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
