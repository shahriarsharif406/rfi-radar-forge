import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Text, Heading, Button, Stack, Inline, Lozenge, SectionMessage, Strong } from '@forge/react';
import { invoke } from '@forge/bridge';

const usd = (n) => '$' + Math.round(n).toLocaleString('en-US');

const Panel = () => {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => { invoke('getDraft').then(setD).catch((e) => setErr(String(e.message || e))); }, []);

  if (err) return <SectionMessage appearance="error" title="RFI Radar could not load"><Text>{err}</Text></SectionMessage>;
  if (!d) return <Text>Reading the spec...</Text>;
  const top = d.matches[0];
  const cite = top ? `Section ${top.id} - ${top.title}` : 'no matching section';
  const exposed = d.rfi.daysLate * d.rfi.dailyCost;
  const approve = async () => { setBusy(true); try { await invoke('approve', { draft: d.draft, citation: cite }); setDone(true); } catch (e) { setErr(String(e.message || e)); } setBusy(false); };

  return (
    <Stack space="space.150">
      <Inline space="space.100" alignBlock="center">
        <Lozenge appearance={d.rfi.daysLate > 0 ? 'removed' : 'success'} isBold>{d.rfi.daysLate > 0 ? `${d.rfi.daysLate} DAYS LATE` : 'ON TIME'}</Lozenge>
        <Text><Strong>{usd(exposed)}</Strong> exposed at {usd(d.rfi.dailyCost)} per day</Text>
      </Inline>
      {d.conflicts.length > 0 ? <SectionMessage appearance="warning" title="Two spec sections disagree"><Text>{d.conflicts.map((c) => `${c.a} says ${c.values[0]} ${c.unit}; ${c.b} says ${c.values[1]} ${c.unit}.`).join(' ')} A person must decide before replying.</Text></SectionMessage> : null}
      <Heading as="h4">Draft answer</Heading>
      <Text>{d.draft}</Text>
      <Text>Source: {cite}{d.source === 'sample' ? ' (sample spec)' : ''}</Text>
      {done ? <SectionMessage appearance="success" title="Posted and approved"><Text>The answer was added as a comment and the RFI was closed if the workflow allows it.</Text></SectionMessage>
        : <Inline space="space.100"><Button appearance="primary" isDisabled={busy || d.rfi.done} onClick={approve}>Approve and post</Button><Text>Nothing is posted until you approve.</Text></Inline>}
    </Stack>
  );
};
ForgeReconciler.render(<React.StrictMode><Panel /></React.StrictMode>);
