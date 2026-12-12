import React, {useMemo, useRef, useState} from 'react';
import { Button, Link, TextField } from '@omnitron-dev/prism/ui';
import { ArrowLeftIcon, ArrowRightIcon } from '@omnitron-dev/prism/icons';
import data from '../data/api-index.json';
import styles from '../components/ApiExplorer/styles.module.css';

// The index is immutable for a published site. Normalize each public path once.
const catalog = data.symbols.map(row => ({
  row,
  name: row.name.toLowerCase(),
  paths: row.imports.map(item => item.path.toLowerCase()).join(' '),
}));
const kinds = [...new Set(data.symbols.map(row => row.kind))].sort();
const pageSize = 40;
const sourceBase = `https://github.com/omnitron-dev/omni/blob/${data.revision}/`;

export default function ApiExplorer() {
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
    <section className={styles.explorer} aria-label="Public API explorer">
      <p className={styles.inventory}>
        <Link href={`https://github.com/omnitron-dev/omni/tree/${data.revision}`}>Source commit {data.revision.slice(0, 9)}</Link>
        {' · '}{data.packages.length} packages · {data.entryPoints.length} entry points · {data.symbols.length.toLocaleString('en')} exports
      </p>
      <div className={styles.filters}>
        <TextField className={styles.search} inputRef={search} type="search" label="Search API"
          size="small" placeholder="Symbol or import path…" value={query}
          onChange={event => { setQuery(event.target.value); setPage(0); }} />
        <TextField select label="Package" size="small" value={pkg} id="api-package"
          slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          onChange={event => { setPackage(event.target.value); setPage(0); }}>
          <option value="">All packages</option>
          {data.packages.map(name => <option key={name} value={name}>{name.replace('@omnitron-dev/', '')}</option>)}
        </TextField>
        <TextField select label="Kind" size="small" value={kind} id="api-export-kind"
          slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          onChange={event => { setKind(event.target.value); setPage(0); }}>
          <option value="">All exports</option>
          {kinds.map(value =>
            <option key={value} value={value}>{value}</option>)}
        </TextField>
        <Button size="small" disabled={!query && !kind && !pkg} onClick={clearFilters}>Clear filters</Button>
      </div>
      <p className={styles.results} ref={summary} tabIndex={-1} role="status" aria-atomic="true">
        {matches.length.toLocaleString('en')} {matches.length === 1 ? 'result' : 'results'}
        {matches.length > 0 && ` · ${page * pageSize + 1}–${Math.min((page + 1) * pageSize, matches.length)}`}
      </p>
      {visible.length ? (
        <ul className={styles.list}>
          {visible.map((row, index) => (
            <li key={`${row.package}:${row.name}:${index}`}>
              <div className={styles.symbol}>
                <code>{row.name}</code>
                <span>{row.kind}</span>
                {row.source && <Link target="_blank" rel="noopener noreferrer" href={sourceBase + row.source} aria-label={`Source for ${row.name}`} className={styles.source}>Source ↗</Link>}
              </div>
              <div className={styles.imports}>
                {row.imports.map(item => (
                  <div key={item.path}>
                    <code>{item.path}</code>
                    <Link href={item.guide} aria-label={`Guide → ${item.path}`}>Guide →</Link>
                  </div>
                ))}
              </div>
            </li>
          ))}
        </ul>
      ) : <p>No matching exports. Try a shorter symbol name or clear the package filter.</p>}
      {pageCount > 1 && (
        <nav className={styles.pagination} aria-label="API results pagination">
          <Button startIcon={<ArrowLeftIcon />} disabled={page === 0} onClick={() => changePage(page - 1)}>Previous</Button>
          <span>Page {page + 1} of {pageCount}</span>
          <Button endIcon={<ArrowRightIcon />} disabled={page + 1 === pageCount} onClick={() => changePage(page + 1)}>Next</Button>
        </nav>
      )}
      <details className={styles.entries}>
        <summary>Browse all package entry points</summary>
        <ul>
          {data.entryPoints.map(entry => (
            <li key={entry.path}><Link href={entry.guide}><code>{entry.path}</code></Link>
              {'kind' in entry && <> · {entry.kind} · <Link target="_blank" rel="noopener noreferrer" href={sourceBase + entry.source}>Source ↗</Link></>}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
