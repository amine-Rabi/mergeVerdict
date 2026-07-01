import { createClient } from 'genlayer-js';
import { testnetBradbury } from 'genlayer-js/chains';
import { TransactionStatus } from 'genlayer-js/types';

export const CONTRACT_ADDRESS = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS as `0x${string}`;
export { TransactionStatus };

export const CATEGORIES = ['tests', 'code_quality', 'security', 'documentation'] as const;
export type Category = (typeof CATEGORIES)[number];

export type Verdict = {
  ready: boolean;
  categories: Record<Category, boolean>;
  reasoning: string;
};

export type JudgeRecord = {
  url: string;
  verdict: Verdict;
  judge: string;
};

// Read-only client (no wallet). Safe in any component.
export const readClient = createClient({ chain: testnetBradbury });

// Wallet client (browser only). Call inside a click handler after connecting.
export function getWriteClient(address: `0x${string}`) {
  return createClient({
    chain: testnetBradbury,
    account: address,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    provider: (window as any).ethereum,
  });
}

export function parseRecord(raw: string): JudgeRecord | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as JudgeRecord;
  } catch {
    return null;
  }
}
