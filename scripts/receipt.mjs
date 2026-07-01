import 'dotenv/config';
import { createClient, createAccount } from 'genlayer-js';
import * as chains from 'genlayer-js/chains';

// Recover the contract address for a deploy tx that timed out client-side but
// is still settling on-chain. Usage: node scripts/receipt.mjs 0x<txHash>
const txHash = process.argv[2];
if (!txHash || !/^0x[0-9a-fA-F]+$/.test(txHash)) {
  console.error('Usage: node scripts/receipt.mjs 0x<txHash>');
  process.exit(1);
}

const NETWORK = process.env.GENLAYER_NETWORK || 'testnetBradbury';
const chain = chains[NETWORK];
if (!chain) {
  console.error(`Unknown network "${NETWORK}".`);
  process.exit(1);
}

const pk = process.env.DEPLOYER_PRIVATE_KEY;
const account = pk && /^0x[0-9a-fA-F]{64}$/.test(pk) ? createAccount(pk) : undefined;
const client = createClient({ chain, account });

for (let i = 0; i < 90; i++) {
  const receipt = await client.getTransaction({ hash: txHash }).catch(() => null);
  const address =
    receipt?.data?.contractAddress ?? receipt?.contractAddress ?? receipt?.recipient;
  if (address) {
    console.log('Deployed at:', address);
    process.exit(0);
  }
  await new Promise((r) => setTimeout(r, 5000));
}
console.error('Still not decided after 7.5 min. Try again later with the same tx hash.');
process.exit(1);
