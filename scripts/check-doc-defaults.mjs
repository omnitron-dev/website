#!/usr/bin/env node
/**
 * Compare the defaults the docs STATE against the defaults the source DECLARES.
 *
 * Type checking cannot see this class: `timeout: 5000` and `timeout: 30000` are
 * both perfectly typed, and a doc that names the wrong one is wrong in the way
 * that costs an operator a night — the number looks authoritative and nothing
 * contradicts it.
 *
 * Two rules this script exists to obey, both learned the hard way:
 *
 *  1. It reads BOTH spellings of a declared default — the `@default` JSDoc tag
 *     and prose `(default: X)`. Reading only the tag silently skipped every
 *     option in titan-notifications, and the run still said "no mismatches".
 *  2. It CONTROLS itself: before reporting, it injects a known-wrong default
 *     into a copy of a real page and requires that it be caught. Without that,
 *     "0 findings" is a statement about the probe, not about the docs.
 *
 * usage: node scripts/check-doc-defaults.mjs <path-to-omni-repo>
 */
import fs from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { documentFiles } from './document-files.js';

const OMNI = process.argv[2];
if (!OMNI || !fs.existsSync(path.join(OMNI, 'packages'))) {
  console.error('usage: node scripts/check-doc-defaults.mjs <path-to-omni-repo>');
  process.exit(2);
}

const PKGS = fs.readdirSync(path.join(OMNI, 'packages'), { withFileTypes: true })
  .filter(entry => entry.isDirectory() && /^titan(?:-|$)/.test(entry.name))
  .map(entry => entry.name);
if (PKGS.length < 15) throw new Error('Titan package discovery is unexpectedly incomplete');

/** A modules/ page documents ONE package. Without this, a page about
 *  titan-health "matches" titan's unrelated option of the same name. */
const PAGE_PKG = {
  redis: 'titan-redis', auth: 'titan-auth', cache: 'titan-cache',
  database: 'titan-database', discovery: 'titan-discovery', events: 'titan-events',
  health: 'titan-health', lock: 'titan-lock', metrics: 'titan-metrics',
  lumen: 'titan-lumen', mailer: 'titan-mailer', storage: 'titan-storage',
  notifications: 'titan-notifications', pm: 'titan-pm', ratelimit: 'titan-ratelimit',
  scheduler: 'titan-scheduler', 'telemetry-relay': 'titan-telemetry-relay',
  config: 'titan', logger: 'titan', 'shared-session': 'titan-auth', 'rls': 'titan',
};

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const JSDOC = /\/\*\*([\s\S]*?)\*\/\s*(?:readonly\s+)?([A-Za-z_$][\w$]*)\??\s*:/g;

function sourceDefaults() {
  const map = new Map(); // option -> [{pkg, value}]
  for (const pkg of PKGS) {
    const root = path.join(OMNI, 'packages', pkg, 'src');
    if (!fs.existsSync(root)) continue;
    for (const f of walk(root)) {
      if (!f.endsWith('.ts') || /\.(spec|test)\.ts$/.test(f)) continue;
      const text = fs.readFileSync(f, 'utf8');
      for (const m of text.matchAll(JSDOC)) {
        const [, doc, name] = m;
        const d = doc.match(/@default\s+([^\s*][^\n*]*)/)
          // Enum prose: "'worker': Worker threads (default, fast)" names
          // the value before the explanation, not "fast" as the default.
          ?? doc.match(/(?:^|\n)\s*\*?\s*-\s*['"`]([^'"`\n]+)['"`][^\n]*\(default(?:[,\s][^)]*)?\)/i)
          ?? doc.match(/\(default(?::|\s)\s*([^)]+)\)/i)
          ?? doc.match(/default:\s*([^\n*]+)/i);
        if (!d) continue;
        const value = d[1].trim().replace(/\*\/$/, '').trim();
        if (!map.has(name)) map.set(name, []);
        map.get(name).push({ pkg, value });
      }
    }
  }
  return map;
}

const norm = (v) =>
  v.trim().replace(/^`|`$/g, '').replace(/\s*\(.*?\)\s*$/, '')
    .replace(/[_'"]/g, '').replace(/\s+/g, ' ').trim().replace(/\.$/, '').toLowerCase();

/**
 * Durations are written one way in source and another in prose: `5000` next to
 * "5 s", `30000` next to "30 seconds". Comparing the strings reported those as
 * disagreements, which is a checker complaining that two spellings of the same
 * number are not the same number.
 *
 * Returns milliseconds for anything that looks like a duration, else null.
 */
const asMillis = (v) => {
  const m = norm(v).match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)\s*(ms|millis(?:econds?)?|s|secs?|seconds?|m|mins?|minutes?|h|hours?|d|days?)?$/);
  if (!m) return null;
  const n = Number(m[1]);
  if (!Number.isFinite(n)) return null;
  const unit = m[2] ?? 'ms';
  const scale = /^(ms|millis)/.test(unit) ? 1
    : /^(s|sec)/.test(unit) ? 1_000
    : /^(m$|min)/.test(unit) ? 60_000
    : /^h/.test(unit) ? 3_600_000
    : /^d/.test(unit) ? 86_400_000
    : 1;
  return n * scale;
};

function scan(docRoot, src) {
  const findings = [];
  for (const f of documentFiles(docRoot)) {
    const base = path.parse(f).name;
    const scope = f.includes(`${path.sep}modules${path.sep}`) ? PAGE_PKG[base] : undefined;
    const lines = fs.readFileSync(f, 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (!/default/i.test(line)) return;
      const names = [...line.matchAll(/`([A-Za-z_$][\w$]*)`/g)].map((m) => m[1]);
      // A line very often names several options and then gives their defaults
      // in the same order — "`initialDelay` / `maxDelay` — bounds (ms).
      // Defaults `100` / `30_000`." Reading only the first value and comparing
      // it against EVERY name on the line reported that correct sentence as a
      // disagreement, which is the one thing a checker guarding docs must not
      // do: a warning that always fires stops being read.
      const vals = [...line.matchAll(
        /[Dd]efaults?\s*(?:to|:)?\s*((?:`[^`]+`(?:\s*(?:\/|,|or|and)\s*)?)+)|\(default:?\s*`?([^`)]+)`?\)/g,
      )].flatMap((m) => (m[1] ? [...m[1].matchAll(/`([^`]+)`/g)].map((v) => v[1]) : [m[2]]));
      if (!names.length || !vals.length) return;
      // Same count: the sentence is a list, so pair by position — that still
      // catches a swap. Otherwise a name only needs to match SOME value on the
      // line; a claim naming a value that appears nowhere is still reported.
      const paired = names.length === vals.length;
      names.forEach((n, idx) => {
        const entries = (src.get(n) ?? []).filter((e) => !scope || e.pkg === scope);
        if (!entries.length) return;
        // "Default to `defaultTTL`" points at another option; it is a
        // reference, not a claim about a value, and reading it as one reported
        // the option as disagreeing with itself.
        const candidates = (paired ? [vals[idx]] : vals)
          .filter((v) => !src.has(v.trim().replace(/^`|`$/g, '')))
          .map(norm)
          .filter(Boolean);
        if (!candidates.length) return;
        const actual = entries.map((e) => norm(e.value));
        const agrees = candidates.some((c) =>
          actual.some((a) => {
            if (a === c) return true;
            const am = asMillis(a);
            const cm = asMillis(c);
            if (am !== null && cm !== null) return am === cm;
            return a.includes(c) || c.includes(a);
          }),
        );
        if (!agrees) {
          findings.push({
            file: f,
            line: i + 1,
            name: n,
            claimed: (paired ? vals[idx] : vals.join(' / ')).trim(),
            entries,
            confirmed: Boolean(scope && paired && candidates.length === 1
              && asMillis(candidates[0]) !== null && actual.every(value => asMillis(value) !== null)),
          });
        }
      });
    });
  }
  return findings;
}

const controlPrefix = path.join(tmpdir(), 'omnitron-doc-defaults-');
const src = sourceDefaults();
if (src.size === 0) {
  console.error('SOURCE MAP EMPTY — the probe read no defaults at all. Aborting.');
  process.exit(2);
}

// ── Control ────────────────────────────────────────────────────────────────
// Pick any option the source map knows, claim a value it certainly does not
// have, and require a finding. A probe that cannot fail here cannot pass.
{
  const [name, entries] = [...src.entries()].find(([, e]) => /^\d+$/.test(norm(e[0].value))) ?? [];
  if (!name) {
    console.error('CONTROL IMPOSSIBLE: no numeric default found to test with. Aborting.');
    process.exit(2);
  }
  // `process.exit` inside the try would skip the `finally`, so a control
  // that fails would leave its temporary directory behind — a path that
  // only runs when the control fails, which is to say almost never.
  const tmp = fs.mkdtempSync(controlPrefix);
  let failure = null;
  try {
    fs.writeFileSync(path.join(tmp, `${entries[0].pkg.replace('titan-', '')}.mdx`),
      `| \`${name}\` | something (default: \`424242\`) |\n`);
    // Not `length === 0`: a filter that breaks can start reporting a
    // different, spurious finding, and a control that only counts would
    // read that as success. The finding has to be about the option we
    // planted the wrong value on.
    const got = scan(tmp, src);
    if (!got.some((f) => f.name === name)) {
      failure =
        `CONTROL FAILED: an injected wrong default for \`${name}\` was not caught` +
        ` — ${got.length} finding(s), about ${got.map((f) => f.name).join(', ') || 'nothing'}. Aborting.`;
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  if (failure) {
    console.error(failure);
    process.exit(2);
  }
  console.log(`control ok — injected wrong default for \`${name}\` was caught`);

  // The opposite error. Everything above proves the probe CAN report; a scan
  // that reported every option would satisfy all of it, since the planted
  // option is among "every". This proves it does not report when the page is
  // right — and it has to be its own page rather than the real docs, or the
  // property would hold only for as long as the real docs happen to agree.
  {
    const agreeing = fs.mkdtempSync(controlPrefix);
    let why = null;
    try {
      fs.writeFileSync(
        path.join(agreeing, `${entries[0].pkg.replace('titan-', '')}.mdx`),
        `- \`${name}\` — as declared (default: \`${norm(entries[0].value)}\`).\n`
      );
      const got = scan(agreeing, src);
      if (got.length > 0) {
        why =
          `CONTROL FAILED: a page that agrees with the source was reported anyway` +
          ` — ${got.length} finding(s), about ${got.map((f) => f.name).join(', ')}. Aborting.`;
      }
    } finally {
      fs.rmSync(agreeing, { recursive: true, force: true });
    }
    if (why) {
      console.error(why);
      process.exit(2);
    }
    console.log('control ok — a page that agrees with the source was not reported');
  }

  // Three filters were added to stop this probe reporting correct sentences:
  // positional pairing for "`a` / `b` — Defaults `x` / `y`", duration-aware
  // comparison so "5 s" equals `5000`, and skipping a "value" that is really
  // another option's NAME. Each of them can blind the probe as easily as it
  // quiets it, so each gets a control of its own. A filter without one is a
  // silent exemption.
  const controls = [
    {
      what: 'a different number containing the declared digits',
      page: (n, v) => `- \`${n}\` — bounds (default: \`${v}424242\`).\n`,
    },
    {
      what: 'a swapped pair on one line',
      page: (n, v) => `- \`${n}\` / \`someOtherKnob\` — bounds. Defaults \`424242\` / \`${v}\`.\n`,
    },
    {
      what: 'a wrong duration written in seconds',
      page: (n) => `- \`${n}\` — how long (default 4242 s).\n`,
    },
    {
      what: 'a wrong value alongside a reference to another option',
      page: (n) => `- \`${n}\` — default to \`${name}\`, otherwise (default: \`424242\`).\n`,
    },
  ];
  for (const c of controls) {
    const dir = fs.mkdtempSync(controlPrefix);
    let why = null;
    try {
      fs.writeFileSync(
        path.join(dir, `${entries[0].pkg.replace('titan-', '')}.mdx`),
        c.page(name, norm(entries[0].value)),
      );
      const got = scan(dir, src);
      if (!got.some((f) => f.name === name)) {
        why =
          `CONTROL FAILED: ${c.what} was not caught` +
          ` — ${got.length} finding(s), about ${got.map((f) => f.name).join(', ') || 'nothing'}. Aborting.`;
      }
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
    if (why) {
      console.error(why);
      process.exit(2);
    }
    console.log(`control ok — ${c.what} was caught`);
  }
}

const findings = scan(path.join(process.cwd(), 'docs', 'titan'), src);
console.log(`\n${src.size} options declare a default in source; ${findings.length} doc claim(s) disagree\n`);
for (const f of findings) {
  console.log(`${path.relative(process.cwd(), f.file)}:${f.line}`);
  console.log(`    \`${f.name}\` doc says ${JSON.stringify(f.claimed)}`);
  console.log(`    source says ${f.entries.map((e) => `${e.pkg}:${e.value}`).join(', ')}`);
}
const confirmed = findings.filter(finding => finding.confirmed);
if (confirmed.length) {
  console.error(`${confirmed.length} numeric default(s) contradict the source in their documented module.`);
  process.exitCode = 1;
}
if (confirmed.length < findings.length) {
  console.log('Review the remaining claims in context. An option name can occur in several packages.');
}
