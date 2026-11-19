// Placeholder page until the Custom UI page (brief I3/I4) lands in step 5.
import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Heading, Text, Spinner } from '@forge/react';
import { invoke } from '@forge/bridge';

const App = () => {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    invoke('getStatus').then(setStatus).catch((e) => setError(String(e)));
  }, []);
  if (error) return <Text>Could not load Avalon: {error}</Text>;
  if (!status) return <Spinner label="Loading Avalon" />;
  return (
    <>
      <Heading as="h2">Avalon</Heading>
      <Text>Control engine loaded. Verdicts: {status.engine.verdicts.join(', ')}.</Text>
    </>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
