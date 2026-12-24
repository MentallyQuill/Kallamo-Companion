import { useEffect, useState } from 'react';

export function CompanionSettings({ client, onConnectionChange }: { client: any; onConnectionChange: (connection: any) => void }) {
  const [host, setHost] = useState('127.0.0.1');
  const [port, setPort] = useState('47343');
  const [devices, setDevices] = useState<any[]>([]);
  const [pairingCode, setPairingCode] = useState('');
  const [deviceName, setDeviceName] = useState('Companion');

  useEffect(() => { client.listDevices().then(setDevices).catch(() => {}); }, [client]);

  async function pair() {
    const result = await client.pair({ code: pairingCode, deviceName });
    client.setToken(result.token);
    onConnectionChange({ host, port: Number(port), token: result.token });
    setDevices(await client.listDevices());
  }

  async function rotate(deviceId: string) {
    const result = await client.rotateDevice(deviceId);
    client.setToken(result.token);
    onConnectionChange({ host, port: Number(port), token: result.token });
  }

  return (
    <section aria-label="Companion connection settings" className="flex flex-col gap-4 rounded-card border border-border-default bg-surface-panel p-5">
      <h2 className="text-lg font-bold">Companion connection</h2>
      <label className="flex flex-col gap-1 text-sm">Host<input value={host} onChange={event => setHost(event.target.value)} className="rounded-control border border-border-default bg-surface-input p-2" /></label>
      <label className="flex flex-col gap-1 text-sm">Port<input value={port} onChange={event => setPort(event.target.value)} className="rounded-control border border-border-default bg-surface-input p-2" /></label>
      <label className="flex flex-col gap-1 text-sm">Pairing code<input value={pairingCode} onChange={event => setPairingCode(event.target.value)} className="rounded-control border border-border-default bg-surface-input p-2 font-mono" /></label>
      <label className="flex flex-col gap-1 text-sm">Device name<input value={deviceName} onChange={event => setDeviceName(event.target.value)} className="rounded-control border border-border-default bg-surface-input p-2" /></label>
      <button type="button" onClick={pair} className="flex min-h-11 items-center justify-center rounded-control bg-accent font-semibold text-on-accent">Pair device</button>
      <div className="flex flex-col gap-2">
        {devices.map(device => <div key={device.deviceId} className="flex items-center justify-between gap-2 text-sm">
          <span>{device.name}</span>
          <div className="flex gap-2">
            <button type="button" onClick={() => rotate(device.deviceId)} className="min-h-11 rounded-control px-3 text-accent">Rotate</button>
            <button type="button" onClick={() => client.revokeDevice(device.deviceId).then(() => setDevices(devices.filter(item => item.deviceId !== device.deviceId)))} className="min-h-11 rounded-control px-3 text-status-danger">Revoke</button>
          </div>
        </div>)}
      </div>
    </section>
  );
}
