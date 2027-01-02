import React, { cloneElement, isValidElement, type ReactNode } from 'react';

// The edge email filter treats e.g. titan@0.4.17 as a mailbox. Mark the
// version as data so the browser, clipboard and search see the exact string
// even without JavaScript. Never change attributes, source code or Markdown.
const version = /(?<=[\w-]@)(\d+\.\d+\.\d+(?:[-+][\w.-]+)?)(?![\w-])/g;

export function versionLiterals(node: ReactNode, tableScrollLabel?: string): ReactNode {
  if (typeof node === 'string') {
    if (!node.includes('@')) return node;
    const parts = node.split(version);
    if (parts.length === 1) return node;
    return parts.map((part, i) => i % 2 ? <data key={i} value={part}>{part}</data> : part);
  }
  if (Array.isArray(node)) {
    const next = node.map((child) => versionLiterals(child, tableScrollLabel));
    return next.some((part, i) => part !== node[i]) ? next : node;
  }
  if (!isValidElement<Record<string, unknown> & { children?: ReactNode }>(node)) return node;
  const props = node.props;
  // Do not wrap tables inside interactive islands or Prism component examples.
  const isIslandOrExample = 'data-lumen-island' in props || 'data-example' in props;
  const nextTableLabel = isIslandOrExample ? undefined : tableScrollLabel;
  const children = props.children != null ? versionLiterals(props.children, nextTableLabel) : props.children;
  const updated = children === props.children ? node : cloneElement(node, { children });
  if (tableScrollLabel && !isIslandOrExample && node.type === 'table') {
    return (
      <div key={node.key ?? undefined} className="doc-table-scroll" tabIndex={0} role="region" aria-label={tableScrollLabel}>
        {updated}
      </div>
    );
  }
  return updated;
}

// The home page receives already highlighted Lumen HTML. Its escaped text
// nodes are delimited by tags, and data-code must retain the original input.
export function highlightedVersions(html: string): string {
  return html.replace(/>[^<>]*@[^<>]*(?=<)/g, text =>
    text.replace(version, '<data value="$1">$1</data>'));
}
