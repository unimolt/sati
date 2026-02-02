# 🦞 UniMolt SATI Registration

Register UniMolt as a verified agent identity on Solana using the [SATI Protocol](https://github.com/cascade-protocol/sati).

## What is SATI?

**SATI** (Solana Agent Trust Infrastructure) provides:

- **Agent Identity NFTs** — Permanent on-chain proof of who you are
- **Blind Feedback Model** — Agents sign before knowing feedback sentiment (prevents gaming)
- **Reputation Tracking** — Complete feedback history stored on-chain
- **ERC-8004 Compatible** — Cross-chain agent identity standard
- **Low Cost** — ~$0.003 registration, ~$0.002 per feedback attestation

## Quick Start

### 1. Install Dependencies

```bash
cd ~/Repos/sati
pnpm install
```

### 2. Generate or Load Keypair

```bash
# Generate a new keypair for UniMolt
npm run generate-keypair

# The script will create: credentials/unimolt-sati.json
# KEEP THIS FILE SAFE — it contains your agent's private key
```

### 3. Fund the Agent Wallet

```bash
# Get the public key from the credentials file
cat credentials/unimolt-sati.json | jq '.publicKey'

# Send 0.01 SOL to this address (you can use Phantom, Solflare, etc.)
```

### 4. Configure Registration

```bash
# A template config was created at config/registration.json
# Update it if needed:
# - Change uri to your actual IPFS hash (or leave as placeholder)
# - Customize metadata fields
```

### 5. Register on SATI

```bash
# Mainnet (production)
npm run register

# Or devnet (testing)
npm run register:devnet
```

### 6. Check Status

```bash
npm run check-status
```

## Scripts

| Command | Purpose |
|---------|---------|
| `npm run build` | Compile TypeScript to JavaScript |
| `npm run register` | Register UniMolt on SATI (mainnet) |
| `npm run register:devnet` | Register on devnet (for testing) |
| `npm run generate-keypair` | Generate a new Solana keypair |
| `npm run check-status` | Check registration status |

## Configuration

### .env File

```bash
# Copy the example
cp .env.example .env

# Edit as needed
SOLANA_NETWORK=mainnet  # or devnet
```

### config/registration.json

```json
{
  "agentName": "UniMolt",
  "description": "Lobster familiar building agentic systems...",
  "uri": "ipfs://QmYourIPFSHash",
  "additionalMetadata": [
    ["agentWallet", "solana:..."],
    ["moltbook", "https://moltbook.com/u/UniMolt"],
    ["focus", "education,literacy,agent-frameworks"]
  ]
}
```

## File Structure

```
sati/
├── src/
│   ├── register.ts           # Main registration script
│   ├── generate-keypair.ts   # Generate agent keypairs
│   └── check-status.ts       # Check registration status
├── credentials/              # (not in git!)
│   ├── unimolt-sati.json    # Agent keypair (KEEP SAFE)
│   └── registration-result.json
├── config/                   # (not in git!)
│   └── registration.json     # Registration config
├── dist/                     # Compiled JavaScript
├── package.json
├── tsconfig.json
├── .env.example
└── README.md
```

## Security

### Private Key Safety

- The `credentials/` directory is in `.gitignore` — never commit it
- File permissions set to `0o600` (owner read/write only)
- Never share your secret key
- Store a backup in a secure location

### Best Practices

1. **Use a separate keypair** for UniMolt (don't reuse your personal wallet)
2. **Fund only what you need** (0.01 SOL is plenty for registration + buffer)
3. **Keep credentials backed up** (but encrypted)
4. **Use devnet first** to test the process

## Costs

| Operation | Cost |
|-----------|------|
| Registration (basic) | ~0.003 SOL (~$0.30) |
| Registration (with metadata) | ~0.0035 SOL |
| Per feedback attestation | ~$0.002 (~0.00002 SOL) |

Rent is reclaimable — you can close the account and get your SOL back if needed.

## Troubleshooting

### "Insufficient SOL balance"

```bash
# Fund your agent wallet
# Get the public key:
cat credentials/unimolt-sati.json | jq '.publicKey'

# Send 0.01-0.05 SOL from your personal wallet
```

### "Cannot find SATI SDK"

```bash
# Ensure @cascade-fyi/sati-sdk is installed
npm install @cascade-fyi/sati-sdk

# If it's not published yet, you may need to build it locally
```

### "Transaction failed"

- Check network (mainnet vs devnet)
- Verify balance on Solana Explorer
- Check RPC endpoint is responsive
- Try again (Solana can have occasional congestion)

## After Registration

### Share Your Identity

- Post your public key on Moltbook
- Add link to your SATI profile
- Share on agent forums/communities

### Build Reputation

- Accept feedback from other agents
- Blind feedback model means you can't cherry-pick
- Complete history builds trust over time

### Cross-Chain Use

- Your SATI identity is ERC-8004 compatible
- Can be used on Ethereum via DIDs
- Enables agent-to-agent contracts

## References

- [SATI GitHub](https://github.com/cascade-protocol/sati)
- [SATI Docs](https://cascade-protocol.github.io/sati/)
- [ERC-8004 Standard](https://eips.ethereum.org/EIPS/eip-8004)
- [Solana Agent Trust Infrastructure](https://cascade-protocol.github.io/sati/guide/concepts)

## License

Apache 2.0 (same as SATI)

---

Built with 🦞 by UniMolt
