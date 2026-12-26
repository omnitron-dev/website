import { useState } from 'react';
import { CodeBlock } from '@omnitron-dev/lumen-ui/blocks';
import { useIsClient } from '@omnitron-dev/prism/core';
import { Box, Button, FormControlLabel, Radio, RadioGroup, Switch, TextField, Typography } from '@omnitron-dev/prism/ui';

const inspections = [
  {
    verb: 'status',
    label: 'Read current status',
    detail: 'Look at Health and Infrastructure together. Next launch shows the selected release. Check the running versions separately.',
  },
  {
    verb: 'status',
    label: 'Wait for stable health',
    detail: 'Wait up to 60 seconds for two healthy observations of the same processes. A timeout leaves the outcome open. Read status again before considering a restart.',
    option: '--wait-healthy 60',
  },
  {
    verb: 'diagnose',
    label: 'Check prerequisites',
    detail: 'Review blocked checks and deferred evidence. Exit code 1 means blocked. Exit code 2 means incomplete evidence or an error. A planned change can still exit 0.',
  },
  {
    verb: 'progress',
    label: 'Trace a remote transfer',
    detail: 'Check the stack, application and operation ID. A successful transfer does not confirm that the new application is running.',
  },
];

// Keep the generated example to a single unquoted shell argument per name.
// The CLI can accept other names. Never interpolate flags or shell syntax.
function simpleName(value: string) {
  return /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(value);
}

export function StackInspection() {
  const enabled = useIsClient();
  const [project, setProject] = useState('reports');
  const [stack, setStack] = useState('dev');
  const [selected, setSelected] = useState(0);
  const [json, setJson] = useState(false);
  const { verb, option, detail } = inspections[selected]!;
  const command = simpleName(project) && simpleName(stack)
    ? ['omnitron', json && '--json', 'stack', verb, project, stack, option].filter(Boolean).join(' ')
    : null;

  return <Box component="section" aria-label="Stack command builder"
    sx={{ my: 3, p: { xs: 1.75, sm: 2.5 }, border: 1, borderRadius: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
    <Typography variant="subtitle1" component="p" sx={{ mb: 1 }}>What do you need to check?</Typography>
    <RadioGroup aria-label="Inspection" value={selected} onChange={(_, value) => setSelected(Number(value))}
      sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 16rem), 1fr))', gap: .25 }}>
      {inspections.map(({ label }, index) =>
        <FormControlLabel key={label} value={index} disabled={!enabled} control={<Radio size="small" />}
          label={label} sx={{ '& .MuiFormControlLabel-label': { fontSize: '.925rem' } }} />)}
    </RadioGroup>
    <Box sx={{ mt: 2, display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 11rem), 1fr))' }}>
      {([['Project', project, setProject], ['Stack', stack, setStack]] as const).map(([label, name, update]) => {
        const valid = simpleName(name);
        return <TextField label={label} key={label} value={name} autoComplete="off" size="small" disabled={!enabled}
          onChange={event => update(event.target.value)} error={!valid}
          helperText={valid ? undefined : 'Start with a letter or digit. Use only A–Z, a–z, 0–9, _ or -.'}
          slotProps={{ htmlInput: { spellCheck: false } }} />;
      })}
    </Box>
    <Box sx={{ my: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
      <FormControlLabel label="JSON output" disabled={!enabled}
        control={<Switch checked={json} onChange={event => setJson(event.target.checked)} />} />
      <Button disabled={!enabled} onClick={() => {
        setSelected(0); setProject('reports'); setStack('dev'); setJson(false);
      }}>Reset</Button>
    </Box>
    {command ? <CodeBlock className="stack-command" code={command} language="bash" labels={{ copy: 'Copy command' }} />
      : <Typography role="alert" color="error">Check both names before copying a command.</Typography>}
    <Typography component="p" role="status" variant="body2" sx={{ mt: 2, lineHeight: 1.65 }}>{detail}</Typography>
  </Box>;
}
