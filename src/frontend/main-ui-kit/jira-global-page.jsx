import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Text, Heading, Button, Stack, Inline, Lozenge, Box, SectionMessage, Strong } from '@forge/react';
import { invoke } from '@forge/bridge';

const LEVEL = { red: ['removed', 'LATE'], amber: ['inprogress', 'DUE SOON'], green: ['success', 'ON TRACK'], done: ['default', 'ANSWERED'] };
const usd = (n) => '$' + Math.round(n).toLocaleString('en-US');

const App = () => {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => invoke('getBoard').then(setData).catch((e) => setErr(String(e.message || e)));
  useEffect(() => { load(); }, []);
  const seed = async () => { setBusy(true); setErr(''); try { await invoke('seedDemo'); await load(); } catch (e) { setErr(String(e.message || e)); } setBusy(false); };

  if (!data) return <Text>Loading RFI Radar...</Text>;
  return (
    <Stack space="space.200">
      <Heading as="h1">RFI Radar</Heading>
      <Box><Heading as="h2">{usd(data.totalAmount)} exposed</Heading><Text>{data.lateCount} late RFIs. Open a late RFI to see the drafted answer, or open RFI Ripple to see who it blocks.</Text></Box>
      {err ? <SectionMessage appearance="error" title="Something went wrong"><Text>{err}</Text></SectionMessage> : null}
      {data.rows.length === 0 ? <SectionMessage title="No RFIs yet"><Text>Create issues with label rfi and a due date, or load the sample Harbor Medical wing project.</Text></SectionMessage> : (
        <Stack space="space.100">
          {data.rows.map((r) => (
            <Inline key={r.key} space="space.150" alignBlock="center">
              <Lozenge appearance={LEVEL[r.level][0]} isBold>{LEVEL[r.level][1]}</Lozenge>
              <Text><Strong>{r.key}</Strong> {r.title}</Text>
              <Text>{r.trade} | {r.daysLate} days late | {usd(r.amount)}</Text>
            </Inline>
          ))}
        </Stack>
      )}
      <Inline space="space.100"><Button appearance="primary" isDisabled={busy} onClick={seed}>Load demo data</Button><Button onClick={load}>Refresh</Button></Inline>
    </Stack>
  );
};
ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
