import React from 'react';
import { ArrowLeft, Gauge } from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';

export const DiagnosticsScreen: React.FC = () => {
  const { diagnostics, runPingTest, activeDevice, systemInfo, navigate } = useSynergi();

  const maxLatency = Math.max(12, ...diagnostics.historyMs);
  const ip = activeDevice?.ip ?? '192.168.1.108';

  return (
    <div className="flex flex-col gap-gutter-xl max-w-5xl w-full">
      <header className="flex items-center justify-between gap-gutter-md flex-wrap">
        <div className="flex items-center gap-gutter-md">
          <button
            type="button"
            aria-label="Back to Connect"
            onClick={() => navigate('connect')}
            className="w-10 h-10 rounded-full bg-surface-container border border-outline-variant text-on-surface flex items-center justify-center hover:border-primary transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex flex-col">
            <h1 className="font-headline text-headline-lg text-on-surface">
              Network &amp; Device Diagnostics
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Real-time Wi-Fi tunnel health between {systemInfo.hostname} and {activeDevice?.name ?? 'paired phone'}.
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={diagnostics.testing}
          onClick={runPingTest}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary-container hover:bg-primary disabled:opacity-60 text-on-primary-container font-label text-label-lg transition-colors"
        >
          <Gauge className={`w-[18px] h-[18px] ${diagnostics.testing ? 'animate-spin' : ''}`} />
          <span>{diagnostics.testing ? 'Testing...' : 'Run Ping Test'}</span>
        </button>
      </header>

      {/* 4 Telemetry Metric Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        <div className="glass-panel border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">LINK SPEED</span>
          <span className="font-headline text-headline-lg text-on-surface tabular-nums">
            {activeDevice?.speedMbps ?? diagnostics.linkSpeedMbps} Mbps
          </span>
          <span className="font-mono text-mono-sm text-secondary">{diagnostics.channel}</span>
        </div>
        <div className="glass-panel border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">LATENCY</span>
          <span className="font-headline text-headline-lg text-on-surface tabular-nums">
            {diagnostics.latencyMs} ms
          </span>
          <span className="font-mono text-mono-sm text-secondary">
            {diagnostics.packetLossPct}% Packet Loss
          </span>
        </div>
        <div className="glass-panel border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">STREAM CODEC</span>
          <span className="font-headline text-headline-lg text-on-surface tabular-nums">
            {diagnostics.codec}
          </span>
          <span className="font-mono text-mono-sm text-on-surface-variant">Hardware Enc</span>
        </div>
        <div className="glass-panel border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">PHONE STORAGE</span>
          <span className="font-headline text-headline-lg text-on-surface tabular-nums">
            {activeDevice?.storageUsedGb ?? 142} / {activeDevice?.storageTotalGb ?? 256} GB
          </span>
          <span className="font-mono text-mono-sm text-on-surface-variant">
            {(activeDevice?.storageTotalGb ?? 256) - (activeDevice?.storageUsedGb ?? 142)} GB Free
          </span>
        </div>
      </section>

      {/* Latency Sparkline Bar Chart */}
      <section className="glass-panel border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-title-lg text-on-surface">Round-Trip Latency History</h2>
          <span className="font-mono text-mono-sm text-on-surface-variant">
            Last test: {diagnostics.lastTestedAt}
          </span>
        </div>
        <div className="flex items-end gap-2 h-28 pt-2">
          {diagnostics.historyMs.map((ms, idx) => (
            <div key={idx} className="flex-1 flex flex-col items-center gap-1">
              <div
                className="w-full rounded-t-md bg-gradient-to-t from-primary-container to-secondary/75 transition-all duration-300"
                style={{ height: `${Math.max(18, Math.round((ms / maxLatency) * 86))}px` }}
                title={`${ms} ms`}
              />
              <span className="font-mono text-[10px] text-on-surface-variant tabular-nums">{ms}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Active Tunnel Ports */}
      <section className="glass-panel border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
        <h2 className="font-headline text-title-lg text-on-surface">Active Local Continuity Channels</h2>
        <div className="divide-y divide-outline-variant">
          <div className="py-gutter-sm flex items-center justify-between gap-2 flex-wrap">
            <span className="font-body text-body-md text-on-surface">LAN Companion Pairing Server</span>
            <span className="font-mono text-mono-sm text-secondary tabular-nums">
              {systemInfo.localIp}:{systemInfo.serverPort} • Ready
            </span>
          </div>
          <div className="py-gutter-sm flex items-center justify-between gap-2 flex-wrap">
            <span className="font-body text-body-md text-on-surface">File &amp; Gallery SFTP Bridge</span>
            <span className="font-mono text-mono-sm text-secondary tabular-nums">
              {ip}:8443 • Encrypted
            </span>
          </div>
          <div className="py-gutter-sm flex items-center justify-between gap-2 flex-wrap">
            <span className="font-body text-body-md text-on-surface">Screen Mirror WebRTC Stream</span>
            <span className="font-mono text-mono-sm text-secondary tabular-nums">
              {ip}:9001 • 120 FPS
            </span>
          </div>
          <div className="py-gutter-sm flex items-center justify-between gap-2 flex-wrap">
            <span className="font-body text-body-md text-on-surface">Super Clipboard &amp; Notes Socket</span>
            <span className="font-mono text-mono-sm text-secondary tabular-nums">
              {ip}:9002 • Active
            </span>
          </div>
        </div>
      </section>
    </div>
  );
};
