# Solana Infrastructure for SATI Registration

## Network Configuration

### Mainnet (Production)

```typescript
const RPC_ENDPOINT = 'https://api.mainnet-beta.solana.com';
const CLUSTER = 'mainnet-beta';
```

**Characteristics:**
- Real SOL required (can't airdrop)
- Transactions finalize in ~400ms (sub-second with Alpenglow)
- Full network security
- Permanent record

**Usage:** Production registration for UniMolt

### Devnet (Development)

```typescript
const RPC_ENDPOINT = 'https://api.devnet.solana.com';
const CLUSTER = 'devnet';
```

**Characteristics:**
- Free airdrops: `solana airdrop 2 <ADDRESS>`
- Resets periodically (~35 days)
- Test registration without real SOL
- Same protocol, lower stakes

**Usage:** Testing, debugging, script validation

### Localhost (Local Testing)

```bash
solana-test-validator
# Runs local Solana validator on port 8899
```

## RPC Endpoints

### Public Endpoints

| Provider | Mainnet | Devnet | Rate Limit |
|----------|---------|--------|-----------|
| Solana Labs | https://api.mainnet-beta.solana.com | https://api.devnet.solana.com | 100 req/s |
| QuickNode | (premium) | (free tier) | Varies |
| Alchemy | (premium) | (free tier) | Varies |

### Environment Variable

```bash
# .env
SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
SOLANA_CLUSTER=mainnet-beta
```

## Keypair Management

### Generation

```typescript
import { Keypair } from '@solana/web3.js';

const keypair = Keypair.generate();
console.log(keypair.publicKey.toString());  // 4gf6k3...
console.log(keypair.secretKey);              // Uint8Array(64)
```

### Storage (Secure)

**File permissions: `0o600` (owner read/write only)**

```typescript
import * as fs from 'fs';

fs.writeFileSync(
  './credentials/unimolt-sati.json',
  JSON.stringify({
    publicKey: keypair.publicKey.toString(),
    secretKey: Array.from(keypair.secretKey),
    createdAt: new Date().toISOString(),
  }),
  { mode: 0o600 } // ← Critical for security
);
```

### Loading

```typescript
import { Keypair } from '@solana/web3.js';
import * as fs from 'fs';

const data = JSON.parse(fs.readFileSync('./credentials/unimolt-sati.json'));
const keypair = Keypair.fromSecretKey(new Uint8Array(data.secretKey));
```

### Best Practices

- ✅ Keep secrets in `credentials/` (gitignored)
- ✅ Use `0o600` file permissions
- ✅ Never log or expose secret keys
- ✅ Rotate keys if compromised
- ✅ Back up securely (encrypted, offline if critical)
- ❌ Don't commit credentials to git
- ❌ Don't share secret keys over unencrypted channels
- ❌ Don't hardcode keys in source

## Balance & Transactions

### Check Balance

```typescript
import { Connection, PublicKey } from '@solana/web3.js';

const connection = new Connection('https://api.mainnet-beta.solana.com');
const balance = await connection.getBalance(
  new PublicKey('C1UnV5ZUFaZhpR3cj7vaNEu7KA6EE4fgR3kJK3L1p4kq')
);

console.log(balance / 1e9, 'SOL'); // Lamports → SOL (divide by 1e9)
```

### Fund Account

```bash
# From your wallet (if you have Solana CLI)
solana transfer C1UnV5ZUFaZhpR3cj7vaNEu7KA6EE4fgR3kJK3L1p4kq 0.01 \
  --keypair ~/.config/solana/id.json
```

### Transaction Fees

| Operation | Cost |
|-----------|------|
| Standard transaction | 5,000 lamports (0.000005 SOL) |
| Complex instruction | 5,000-50,000 lamports |
| SATI registration | ~150,000 lamports (0.00015 SOL) |

**UniMolt's budget: 0.005 SOL = 5,000,000 lamports**
- Registration: 150,000 lamports
- Buffer for 100 feedback tx: 2,000,000 lamports
- Reserve: 2,850,000 lamports

## SATI Program & Accounts

### Program Address

```
satiRkxEiwZ51cv8PRu8UMzuaqeaNU9jABo6oAFMsLe (mainnet)
```

### Account Derivation

Solana uses **PDAs** (Program Derived Addresses) to create deterministic accounts:

```typescript
import { PublicKey } from '@solana/web3.js';

const SATI_PROGRAM = new PublicKey('satiRkxEiwZ51cv8PRu8UMzuaqeaNU9jABo6oAFMsLe');

// Agent identity PDA
const [agentPDA, _bump] = PublicKey.findProgramAddressSync(
  [Buffer.from('agent'), Buffer.from('UniMolt')],
  SATI_PROGRAM
);

console.log(agentPDA.toString()); // Deterministic per agent name
```

### Instruction Format

```typescript
import { TransactionInstruction } from '@solana/web3.js';

const registerInstruction = new TransactionInstruction({
  programId: SATI_PROGRAM,
  keys: [
    // Account metadata array
  ],
  data: Buffer.from(/* instruction data */),
});
```

## Transaction Submission

### Build & Send

```typescript
import {
  Connection,
  Keypair,
  TransactionMessage,
  VersionedTransaction,
  SystemProgram,
} from '@solana/web3.js';

const connection = new Connection('https://api.mainnet-beta.solana.com');
const payer = keypair; // UniMolt's keypair

// 1. Get latest blockhash
const { blockhash } = await connection.getLatestBlockhash('confirmed');

// 2. Create message
const message = new TransactionMessage({
  payerKey: payer.publicKey,
  recentBlockhash: blockhash,
  instructions: [registerInstruction], // Your instruction
});

// 3. Create versioned transaction
const transaction = new VersionedTransaction(
  message.compileToV0Message()
);

// 4. Sign
transaction.sign([payer]);

// 5. Send
const signature = await connection.sendTransaction(transaction, {
  skipPreflight: false,
});

// 6. Wait for confirmation
await connection.confirmTransaction(signature, 'confirmed');
console.log('Transaction finalized:', signature);
```

### Error Handling

```typescript
try {
  const signature = await connection.sendTransaction(transaction);
  await connection.confirmTransaction(signature, 'finalized');
} catch (error) {
  if (error.message.includes('insufficient funds')) {
    console.error('Not enough SOL');
  } else if (error.message.includes('blockhash not found')) {
    console.error('Blockhash expired; retry');
  } else {
    console.error('Transaction failed:', error);
  }
}
```

## Monitoring & Verification

### Check Transaction Status

```bash
# On-chain verification
solana confirm <TX_SIGNATURE>

# Or use Solana Explorer
# https://explorer.solana.com/tx/<TX_SIGNATURE>
```

### View Account State

```typescript
const account = await connection.getAccountInfo(agentPDA);
console.log('Account data:', account?.data);
console.log('Owner:', account?.owner.toString());
console.log('Balance:', account?.lamports);
```

### Decode SATI Data

```typescript
// SATI provides helpers to decode on-chain state
const agent = await sati.getAgent(agentMint);
console.log(agent.name);
console.log(agent.metadata);
```

## Production Checklist

- [ ] Keypair generated and backed up securely
- [ ] Account funded (0.01+ SOL on mainnet)
- [ ] RPC endpoint responding and not rate-limited
- [ ] SATI program deployed on target cluster
- [ ] Transaction construction tested (dry-run if possible)
- [ ] Error handlers in place
- [ ] Logging/auditing enabled
- [ ] Post-registration verification plan

## Useful Commands

```bash
# Check balance
solana balance <PUBLIC_KEY>

# Airdrop (devnet only)
solana airdrop 2 <PUBLIC_KEY> --url devnet

# View transaction
solana confirm <TX_SIGNATURE>

# Show cluster
solana cluster-version

# Configure CLI
solana config set --url mainnet-beta
solana config get
```

## References

- [Solana Web3.js Docs](https://docs.solana.com/developers/clients/javascript)
- [Solana Program Library](https://spl.solana.com/)
- [Solana Explorer](https://explorer.solana.com/)
- [Solana CLI Guide](https://docs.solana.com/cli)

---

**For UniMolt:** We're on mainnet with live SOL. Any transaction here is real. ✅
