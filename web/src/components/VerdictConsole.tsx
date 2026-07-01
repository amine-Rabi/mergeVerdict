'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  CONTRACT_ADDRESS,
  CATEGORIES,
  TransactionStatus,
  getWriteClient,
  parseRecord,
  readClient,
  type Category,
  type JudgeRecord,
} from '@/lib/genlayer';

const CATEGORY_LABELS: Record<Category, string> = {
  tests: 'Tests',
  code_quality: 'Code Quality',
  security: 'Security',
  documentation: 'Documentation',
};

type Phase = 'idle' | 'submitting' | 'deliberating' | 'done' | 'error';

async function readLatest(): Promise<JudgeRecord | null> {
  const raw = (await readClient.readContract({
    address: CONTRACT_ADDRESS,
    functionName: 'get_latest',
    args: [],
  })) as string;
  return parseRecord(raw);
}

export default function VerdictConsole() {
  const [url, setUrl] = useState('');
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState('');
  const [record, setRecord] = useState<JudgeRecord | null>(null);
  const [stats, setStats] = useState<{ total: number; ready: number; not_ready: number } | null>(
    null,
  );

  const configured = Boolean(CONTRACT_ADDRESS);

  const refreshStats = useCallback(async () => {
    if (!configured) return;
    try {
      const s = (await readClient.readContract({
        address: CONTRACT_ADDRESS,
        functionName: 'get_stats',
        args: [],
      })) as { total: number; ready: number; not_ready: number };
      setStats(s);
    } catch {
      /* stats are best-effort */
    }
  }, [configured]);

  useEffect(() => {
    refreshStats();
  }, [refreshStats]);

  const submit = useCallback(async () => {
    setError('');
    if (!configured) {
      setError('No contract configured. Set NEXT_PUBLIC_CONTRACT_ADDRESS.');
      return;
    }
    if (!/^https?:\/\//.test(url)) {
      setError('Enter a full pull request URL (https://…).');
      return;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const eth = (window as any).ethereum;
    if (!eth) {
      setError('No Ethereum wallet found. Install a wallet to submit a verdict.');
      return;
    }

    try {
      setPhase('submitting');
      const [address] = await eth.request({ method: 'eth_requestAccounts' });
      const client = getWriteClient(address as `0x${string}`);

      const before = await readLatest().catch(() => null);
      const beforeKey = before ? JSON.stringify(before) : '';

      const txHash = await client.writeContract({
        address: CONTRACT_ADDRESS,
        functionName: 'judge',
        args: [url],
        value: 0n,
      });

      setPhase('deliberating');

      // Best-effort wait — never throw-block on it (Bradbury consensus is slow).
      try {
        await client.waitForTransactionReceipt({
          hash: txHash,
          status: TransactionStatus.ACCEPTED,
          interval: 4000,
          retries: 75, // 4s x 75 = 5 min
        });
      } catch {
        /* surfaced via polling below */
      }

      // Poll the contract read until the new verdict appears.
      const deadline = Date.now() + 5 * 60 * 1000;
      while (Date.now() < deadline) {
        const latest = await readLatest().catch(() => null);
        if (latest && JSON.stringify(latest) !== beforeKey && latest.url === url) {
          setRecord(latest);
          setPhase('done');
          refreshStats();
          return;
        }
        await new Promise((r) => setTimeout(r, 4000));
      }
      setError('Consensus is taking longer than expected. Check back shortly.');
      setPhase('error');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
      setPhase('error');
    }
  }, [url, configured, refreshStats]);

  const busy = phase === 'submitting' || phase === 'deliberating';

  return (
    <section id="tribunal" className="mx-auto w-full max-w-3xl px-6">
      <div className="panel p-6 sm:p-8">
        <label className="mono block text-xs uppercase tracking-[0.2em] text-[var(--color-ink-faint)]">
          Pull request under review
        </label>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://github.com/owner/repo/pull/42"
            disabled={busy}
            className="mono flex-1 rounded-xl border border-[var(--color-line)] bg-[var(--color-void)] px-4 py-3 text-sm text-[var(--color-ink)] outline-none placeholder:text-[var(--color-ink-faint)] focus:border-[var(--color-ember)]"
            onKeyDown={(e) => e.key === 'Enter' && !busy && submit()}
          />
          <button
            onClick={submit}
            disabled={busy}
            className="rounded-xl bg-[var(--color-ember)] px-6 py-3 font-medium text-[var(--color-void)] transition hover:bg-[var(--color-ember-soft)] disabled:opacity-50"
          >
            {busy ? 'Deliberating…' : 'Convene tribunal'}
          </button>
        </div>

        {error && <p className="mono mt-4 text-sm text-[var(--color-fail)]">{error}</p>}

        {!configured && (
          <p className="mono mt-4 text-sm text-[var(--color-pending)]">
            Contract address not set — this is a preview. Deploy the contract and set
            NEXT_PUBLIC_CONTRACT_ADDRESS.
          </p>
        )}

        {phase === 'deliberating' && <Deliberating />}
        {phase === 'done' && record && <VerdictReveal record={record} />}
      </div>

      {stats && (
        <div className="mono mt-4 flex justify-center gap-6 text-xs uppercase tracking-[0.15em] text-[var(--color-ink-faint)]">
          <span>{stats.total} reviewed</span>
          <span className="text-[var(--color-pass)]">{stats.ready} ready</span>
          <span className="text-[var(--color-fail)]">{stats.not_ready} not ready</span>
        </div>
      )}
    </section>
  );
}

function Deliberating() {
  return (
    <div className="mt-6 rounded-xl border border-[var(--color-line)] bg-[var(--color-void)] p-5">
      <div className="mono flex items-center gap-3 text-sm text-[var(--color-ember)]">
        <span className="pending-dot inline-block h-2 w-2 rounded-full bg-[var(--color-ember)]" />
        Validators are independently re-running the review…
      </div>
      <p className="mt-2 text-sm text-[var(--color-ink-dim)]">
        A leader proposes a verdict; every validator re-fetches the PR and re-judges it. The round
        only settles when they agree on the same five flags. This can take a few minutes.
      </p>
      <div className="relative mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-line)]">
        <div className="scanline absolute inset-0" />
      </div>
    </div>
  );
}

function VerdictReveal({ record }: { record: JudgeRecord }) {
  const { verdict } = record;
  return (
    <div className="mt-6">
      <div
        className={`flex items-center justify-between rounded-xl border p-5 ${
          verdict.ready
            ? 'border-[var(--color-pass)] bg-[color-mix(in_srgb,var(--color-pass)_10%,transparent)]'
            : 'border-[var(--color-fail)] bg-[color-mix(in_srgb,var(--color-fail)_10%,transparent)]'
        }`}
      >
        <div>
          <div className="mono text-xs uppercase tracking-[0.2em] text-[var(--color-ink-faint)]">
            Consensus verdict
          </div>
          <div
            className="mt-1 text-2xl font-bold"
            style={{ color: verdict.ready ? 'var(--color-pass)' : 'var(--color-fail)' }}
          >
            {verdict.ready ? 'Ready to merge' : 'Not ready'}
          </div>
        </div>
        <div
          className="text-4xl"
          style={{ color: verdict.ready ? 'var(--color-pass)' : 'var(--color-fail)' }}
        >
          {verdict.ready ? '✓' : '✕'}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {CATEGORIES.map((c) => {
          const ok = verdict.categories[c];
          return (
            <div
              key={c}
              className="flex items-center justify-between rounded-xl border border-[var(--color-line)] bg-[var(--color-void)] px-4 py-3"
            >
              <span className="text-sm text-[var(--color-ink-dim)]">{CATEGORY_LABELS[c]}</span>
              <span
                className="mono text-xs font-medium uppercase tracking-[0.15em]"
                style={{ color: ok ? 'var(--color-pass)' : 'var(--color-fail)' }}
              >
                {ok ? 'Pass' : 'Fail'}
              </span>
            </div>
          );
        })}
      </div>

      {verdict.reasoning && (
        <p className="mt-4 text-sm leading-relaxed text-[var(--color-ink-dim)]">
          <span className="mono text-[var(--color-ink-faint)]">// </span>
          {verdict.reasoning}
        </p>
      )}
    </div>
  );
}
