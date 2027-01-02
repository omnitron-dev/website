import React, { useMemo, useRef, useState } from 'react';
import { useIsClient } from '@omnitron-dev/prism/core';
import { Button, Link, TextField } from '@omnitron-dev/prism/ui';
import { ArrowLeftIcon, ArrowRightIcon } from '@omnitron-dev/prism/icons';
import data from '../data/api-index.json';
import { localizeRoute, resolveLocale, type SiteLocale } from './i18n.ts';
import { ISLAND_STRINGS } from './island-locales.ts';
import { formatApiResultUnit } from './island-ui-labels.ts';

// The index is immutable for a published site. Normalize each public path once.
const catalog = data.symbols.map(row => ({
  row,
  name: row.name.toLowerCase(),
  paths: row.imports.map(item => item.path.toLowerCase()).join(' '),
}));
const kinds = [...new Set(data.symbols.map(row => row.kind))].sort();
const pageSize = 40;
const sourceBase = `https://github.com/omnitron-dev/omni/blob/${data.revision}/`;

export default function ApiExplorer({ locale: rawLocale = 'en' }: { locale?: SiteLocale }) {
  const locale = resolveLocale(rawLocale);
  const t = ISLAND_STRINGS[locale].api;
  const interactive = useIsClient();
  const formatNum = (n: number) => n.toLocaleString(locale === 'en' ? 'en' : locale);
  const [query, setQuery] = useState('');
  const [pkg, setPackage] = useState('');
  const [kind, setKind] = useState('');
  const [page, setPage] = useState(0);
  const search = useRef<HTMLInputElement>(null);
  const summary = useRef<HTMLParagraphElement>(null);
  const matches = useMemo(() => {
    const term = query.trim().toLowerCase();
    const words = term.split(/\s+/).filter(Boolean);
    const exact = [], prefix = [], other = [];
    for (const { row, name, paths } of catalog) {
      if ((pkg && row.package !== pkg) || (kind && row.kind !== kind)) continue;
      if (!words.every(word => name.includes(word) || paths.includes(word))) continue;
      if (name === term) exact.push(row);
      else if (name.startsWith(term)) prefix.push(row);
      else other.push(row);
    }
    return [...exact, ...prefix, ...other];
  }, [query, pkg, kind]);
  const clearFilters = () => {
    setQuery('');
    setPackage('');
    setKind('');
    setPage(0);
    search.current?.focus();
  };
  const changePage = (next: number) => {
    setPage(next);
    summary.current?.focus({ preventScroll: true });
    summary.current?.scrollIntoView({ block: 'start' });
  };
  const pageCount = Math.max(1, Math.ceil(matches.length / pageSize));
  const visible = matches.slice(page * pageSize, (page + 1) * pageSize);

  return (
    <section className="api-explorer" aria-label={t.regionAria}>
      <p className="api-inventory">
        <Link target="_blank" rel="noopener noreferrer" href={`https://github.com/omnitron-dev/omni/tree/${data.revision}`}>{t.sourceCommit} {data.revision.slice(0, 9)}</Link>
        {' · '}{data.packages.length} {t.packagesUnit} · {data.entryPoints.length} {t.entryPointsUnit} · {formatNum(data.symbols.length)} {t.exportsUnit}
      </p>
      <div className="api-filters">
        <TextField className="api-search" inputRef={search} type="search" label={t.searchLabel} disabled={!interactive}
          size="small" placeholder={t.searchPlaceholder} value={query}
          onChange={event => { setQuery(event.target.value); setPage(0); }} />
        <TextField select label={t.packageLabel} size="small" value={pkg} id="api-package" disabled={!interactive}
          slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          onChange={event => { setPackage(event.target.value); setPage(0); }}>
          <option value="">{t.allPackages}</option>
          {data.packages.map(name => <option key={name} value={name}>{name.replace('@omnitron-dev/', '')}</option>)}
        </TextField>
        <TextField select label={t.kindLabel} size="small" value={kind} id="api-export-kind" disabled={!interactive}
          slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          onChange={event => { setKind(event.target.value); setPage(0); }}>
          <option value="">{t.allExports}</option>
          {kinds.map(value =>
            <option key={value} value={value}>{value}</option>)}
        </TextField>
        <Button size="small" disabled={!query && !kind && !pkg} onClick={clearFilters}>{t.clearFilters}</Button>
      </div>
      <p className="api-results" ref={summary} tabIndex={-1} role="status" aria-atomic="true">
        {formatNum(matches.length)} {formatApiResultUnit(locale, matches.length, t.resultSingular, t.resultPlural)}
        {matches.length > 0 && ` · ${page * pageSize + 1}–${Math.min((page + 1) * pageSize, matches.length)}`}
      </p>
      {visible.length ? (
        <ul className="api-list">
          {visible.map((row, index) => (
            <li key={`${row.package}:${row.name}:${index}`}>
              <div className="api-symbol">
                <code>{row.name}</code>
                <span>{row.kind}</span>
                {row.source && <Link target="_blank" rel="noopener noreferrer" href={sourceBase + row.source} aria-label={t.sourceFor(row.name)} className="api-source">{t.sourceLink}</Link>}
              </div>
              <div className="api-imports">
                {row.imports.map(item => (
                  <div key={item.path}>
                    <code>{item.path}</code>
                    <Link href={localizeRoute(item.guide, locale)} aria-label={t.guideFor(item.path)}>{t.guideLink}</Link>
                  </div>
                ))}
              </div>
            </li>
          ))}
        </ul>
      ) : <p>{t.noMatches}</p>}
      {pageCount > 1 && (
        <nav className="api-pagination" aria-label={t.paginationAria}>
          <Button startIcon={<ArrowLeftIcon />} disabled={page === 0} onClick={() => changePage(page - 1)}>{t.previous}</Button>
          <span>{t.pageOf(page + 1, pageCount)}</span>
          <Button endIcon={<ArrowRightIcon />} disabled={!interactive || page + 1 === pageCount} onClick={() => changePage(page + 1)}>{t.next}</Button>
        </nav>
      )}
      <details className="api-entries">
        <summary>{t.browseEntryPoints}</summary>
        <ul>
          {data.entryPoints.map(entry => (
            <li key={entry.path}><Link href={localizeRoute(entry.guide, locale)}><code>{entry.path}</code></Link>
              {'kind' in entry && <> · {entry.kind} · <Link target="_blank" rel="noopener noreferrer" href={sourceBase + entry.source} aria-label={t.sourceFor(entry.path)}>{t.sourceLink}</Link></>}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
