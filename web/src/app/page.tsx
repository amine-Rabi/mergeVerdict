import VerdictConsole from '@/components/VerdictConsole';
import HeroMount from '@/components/HeroMount';

const DIMENSIONS = [
  { k: 'tests', n: 'Tests', d: 'Present, passing, and covering the change.' },
  { k: 'code_quality', n: 'Code Quality', d: 'Clean, reviewed, free of obvious defects.' },
  { k: 'security', n: 'Security', d: 'No secrets, injection, or unsafe changes.' },
  { k: 'documentation', n: 'Documentation', d: 'Description, docs, and comments adequate.' },
];

export default function Home() {
  return (
    <main className="chamber-bg relative min-h-screen overflow-hidden">
      <div className="grid-overlay pointer-events-none absolute inset-0" />

      {/* Hero */}
      <section className="relative mx-auto flex min-h-[92vh] max-w-6xl flex-col items-center justify-center px-6 py-20 text-center">
        <div className="pointer-events-none absolute inset-0 -mx-6 opacity-60">
          <HeroMount />
        </div>

        {/* readability scrim over the glow */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(60% 55% at 50% 45%, rgba(7,7,10,0.78) 0%, rgba(7,7,10,0.45) 40%, transparent 75%)',
          }}
        />

        <div className="relative z-10">
          <span className="mono inline-flex items-center gap-2 rounded-full border border-[var(--color-line)] bg-[var(--color-panel)]/60 px-4 py-1.5 text-xs uppercase tracking-[0.25em] text-[var(--color-ink-dim)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-ember)]" />
            GenLayer · Optimistic Democracy
          </span>

          <h1 className="mt-8 font-[family-name:var(--font-display)] text-5xl font-bold leading-[1.05] tracking-tight sm:text-7xl">
            Is this pull request
            <br />
            <span className="ember-text">ready?</span>
          </h1>

          <p className="mx-auto mt-6 max-w-xl text-lg text-[var(--color-ink-dim)]">
            A company asks the question once. A tribunal of independent validators inspects the PR,
            re-runs the judgment, and settles on a single verdict no one node can forge.
          </p>

          <a
            href="#tribunal"
            className="mono glow-ring mt-10 inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--color-ember)] px-8 py-4 text-sm font-medium uppercase tracking-[0.15em] text-[var(--color-void)] transition hover:bg-[var(--color-ember-soft)]"
          >
            Convene the tribunal
            <span aria-hidden>→</span>
          </a>
        </div>
      </section>

      {/* Dimensions */}
      <section className="relative mx-auto max-w-6xl px-6 py-16">
        <h2 className="mono mb-8 text-center text-xs uppercase tracking-[0.3em] text-[var(--color-ink-faint)]">
          Four dimensions of inspection
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {DIMENSIONS.map((d, i) => (
            <div key={d.k} className="panel p-6 transition hover:border-[var(--color-ember)]">
              <div className="mono text-xs text-[var(--color-ember)]">
                {String(i + 1).padStart(2, '0')}
              </div>
              <h3 className="mt-3 font-[family-name:var(--font-display)] text-lg font-medium">
                {d.n}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-dim)]">{d.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Console */}
      <section className="relative py-16">
        <VerdictConsole />
      </section>

      {/* How it works */}
      <section className="relative mx-auto max-w-3xl px-6 pb-24 pt-8">
        <div className="panel p-6 sm:p-8">
          <h2 className="mono text-xs uppercase tracking-[0.3em] text-[var(--color-ink-faint)]">
            How consensus is reached
          </h2>
          <ol className="mt-5 space-y-4 text-sm text-[var(--color-ink-dim)]">
            <li className="flex gap-3">
              <span className="ember-text mono">01</span>
              <span>
                The leader fetches the pull request page and asks an LLM to score all four
                dimensions.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="ember-text mono">02</span>
              <span>
                Every validator independently re-fetches and re-judges — the verdict is normalized
                to five booleans so results are exactly comparable.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="ember-text mono">03</span>
              <span>
                The round settles only when validators agree. The verdict is written on-chain,
                tamper-resistant and auditable.
              </span>
            </li>
          </ol>
        </div>
        <p className="mono mt-8 text-center text-xs text-[var(--color-ink-faint)]">
          Running on the Bradbury testnet
        </p>
      </section>
    </main>
  );
}
