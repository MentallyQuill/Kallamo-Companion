import { useState } from 'react';
import { pairConnection } from '../../lib/connection';

export function ConnectionScreen({ client, onConnected }: { client: any; onConnected: (connection: any) => void }) {
  const [host, setHost] = useState('127.0.0.1');
  const [port, setPort] = useState('47343');
  const [code, setCode] = useState('');
  const [deviceName, setDeviceName] = useState('Companion');
  const [error, setError] = useState('');

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    try {
      const connection = await pairConnection(client, { host, port: Number(port), code, deviceName });
      onConnected(connection);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not connect to Kallamo.');
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-bold text-text-primary">Connect to Kallamo</h1>
      <label className="flex flex-col gap-1 text-sm">Host<input value={host} onChange={event => setHost(event.target.value)} className="rounded-control border border-border-default bg-surface-input p-2" /></label>
      <label className="flex flex-col gap-1 text-sm">Port<input value={port} onChange={event => setPort(event.target.value)} className="rounded-control border border-border-default bg-surface-input p-2" /></label>
      <label className="flex flex-col gap-1 text-sm">Pairing code<input value={code} onChange={event => setCode(event.target.value)} className="rounded-control border border-border-default bg-surface-input p-2 font-mono" /></label>
      <label className="flex flex-col gap-1 text-sm">Device name<input value={deviceName} onChange={event => setDeviceName(event.target.value)} className="rounded-control border border-border-default bg-surface-input p-2" /></label>
      {error && <p role="alert" className="text-sm text-status-danger">{error}</p>}
      <button type="submit" className="rounded-control bg-accent p-3 font-semibold text-on-accent">Pair and connect</button>
    </form>
  );
}
