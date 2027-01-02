import { useState } from 'react';
import { DurationPicker } from '@omnitron-dev/prism/components';

export default function DurationExample() {
  const [seconds, setSeconds] = useState<number | null>(3600);
  const [valid, setValid] = useState(true);
  return <>
    <DurationPicker value={seconds} onChange={setSeconds} onValidityChange={setValid} labels={{ presets: { permanent: 'Permanent' } }} />
    <output>{valid ? (seconds === null ? 'Permanent' : `${seconds} seconds`) : 'Invalid duration'}</output>
  </>;
}
