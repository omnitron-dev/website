import React, { cloneElement, isValidElement, type ReactNode } from 'react';

// The edge email filter treats e.g. titan@0.4.17 as a mailbox. Mark the
// version as data so the browser, clipboard and search see the exact string
// even without JavaScript. Never change attributes, source code or Markdown.
const version = /(?<=[\w-]@)(\d+\.\d+\.\d+(?:[-+][\w.-]+)?)(?![\w-])/g;

export function versionLiterals(node: ReactNode): ReactNode {
  if (typeof node === 'string') {
    if (!node.includes('@')) return node;
    const parts = node.split(version);
    if (parts.length === 1) return node;
    return parts.map((part, i) => i % 2 ? <data key={i} value={part}>{part}</data> : part);
  }
  if (Array.isArray(node)) {
    const next = node.map(versionLiterals);
    return next.some((part, i) => part !== node[i]) ? next : node;
  }
  if (!isValidElement<{ children?: ReactNode }>(node) || node.props.children == null) return node;
  const children = versionLiterals(node.props.children);
  return children === node.props.children ? node : cloneElement(node, { children });
}

// The home page receives already highlighted Lumen HTML. Its escaped text
// nodes are delimited by tags, and data-code must retain the original input.
export function highlightedVersions(html: string): string {
  return html.replace(/>[^<>]*@[^<>]*(?=<)/g, text =>
    text.replace(version, '<data value="$1">$1</data>'));
}
