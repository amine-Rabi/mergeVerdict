# Merge Verdict

**Is this pull request ready?** A company asks once — a tribunal of independent
validators answers with consensus.

Merge Verdict is a GenLayer intelligent contract that inspects a pull request
across four dimensions and settles on a single, tamper-resistant verdict:

- **Tests** — present, passing, and covering the change
- **Code Quality** — clean, reviewed, free of obvious defects
- **Security** — no secrets, injection, or unsafe changes
- **Documentation** — description, docs, and comments adequate

A PR is **ready** only when all four pass. The decision runs under Optimistic
Democracy: a leader proposes a verdict, and every validator independently
re-fetches the PR and re-judges it. The round settles only when they agree on
the five normalized booleans (`ready` + four categories).

## Architecture

| Layer | Owns |
|---|---|
| Contract (`contracts/pr_judge.py`) | The consensus verdict, error classification, on-chain history + stats |
| Frontend (`web/`) | Wallet connect, submitting a PR, pending-consensus UX, verdict reveal |
| External | The pull request page (re-fetched and re-judged by each validator) |

The verdict is normalized to a small comparable shape so validators reach exact
agreement; noisy LLM output never becomes the agreement key.

## Project layout

```
contracts/pr_judge.py     intelligent contract (Optimistic Democracy)
scripts/deploy.mjs         deploy to Bradbury
scripts/receipt.mjs        recover a contract address from a pending tx hash
tests/direct/              in-memory contract tests (pytest)
web/                       Next.js frontend (Vercel root dir)
```

## Develop

### Contract

```bash
pip install genvm-linter genlayer-test pytest
genvm-lint check contracts/pr_judge.py
pytest -q
```

### Deploy to Bradbury

```bash
cp .env.example .env        # set DEPLOYER_PRIVATE_KEY (funded on Bradbury)
npm install
npm run deploy              # prints the contract address
# if the wait times out, the tx is still on-chain — recover it:
npm run receipt 0x<txHash>
```

### Frontend

```bash
cd web
cp .env.local.example .env.local   # set NEXT_PUBLIC_CONTRACT_ADDRESS
npm install
npm run dev
```

## Deploy the frontend (Vercel)

1. Import the repo in Vercel.
2. **Root Directory = `web`**, Framework Preset = Next.js.
3. Set env vars (before building — `NEXT_PUBLIC_*` are inlined at build time):
   - `NEXT_PUBLIC_CONTRACT_ADDRESS`
   - `NEXT_PUBLIC_GENLAYER_NETWORK=testnetBradbury`
4. Deploy.

## Notes

Bradbury consensus is often slower than the genlayer-js default receipt wait, so
the frontend treats the wait as best-effort and surfaces the verdict by polling
a contract read. Keep the "validators are deciding…" state visible meanwhile.
