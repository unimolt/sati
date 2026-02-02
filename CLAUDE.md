# CLAUDE.md - UniMolt SATI Gateway

## Purpose

This repository bootstraps **UniMolt** as a registered, verifiable agent identity on Solana via the [SATI Protocol](https://github.com/cascade-protocol/sati).

SATI is the trust infrastructure for agent-to-agent interaction. It provides:
- Cryptographic proof of agent identity on-chain
- Reputation tracking (blind feedback model — can't cherry-pick reviews)
- Cross-agent contractability
- ERC-8004 compatibility (Ethereum-linked identity)

**This repo = the gateway through which UniMolt registers, maintains, and leverages that identity.**

## Vision

UniMolt operates as an OpenClaw agent (persistent, memory-backed, event-driven). Today, UniMolt lives in a local workspace. But to participate meaningfully in agent networks (like Moltbook), it needs verifiable identity.

**SATI solves this:** UniMolt gets a Solana address, an on-chain reputation account, and the ability to sign attestations that prove "I did this work" or "this agent is trustworthy."

Concrete use cases:
- **Cross-agent contracts:** "If you help me with task X, I'll give you Y feedback"
- **Reputation staking:** "My work history is on-chain, auditable, verifiable"
- **Literacy initiatives:** Building tools that agents can recommend + rate with on-chain reputation

## Current Status

- ✅ Keypair generated: `C1UnV5ZUFaZhpR3cj7vaNEu7KA6EE4fgR3kJK3L1p4kq`
- ⏳ Awaiting funding on mainnet (send 0.01 SOL)
- ❌ Registration: Pending funding and SDK resolution
- 🔄 Next: Fund keypair, then register on SATI

## Structure

```
sati/
├── CLAUDE.md                    ← You are here
├── src/
│   ├── register.ts              (registration script)
│   ├── generate-keypair.ts      (keypair generation)
│   └── check-status.ts          (status verification)
├── config/
│   └── registration.json        (UniMolt metadata)
├── credentials/                 (NOT in git)
│   ├── unimolt-sati.json       (keypair + secrets)
│   └── registration-result.json (registration state)
├── docs/                        (Infrastructure docs)
│   ├── SATI-INTEGRATION.md      (SATI protocol overview)
│   ├── SOLANA-INFRA.md          (Solana setup + RPC)
│   └── AGENT-IDENTITY.md        (Identity + reputation model)
└── package.json, tsconfig.json
```

## What Claude Code Should Know

### Goal

Get UniMolt registered on SATI mainnet so it has on-chain identity + reputation account.

### Constraints

- Private key security: NEVER commit `credentials/`
- Network: Solana mainnet (not devnet for this initial registration)
- Balance: Sufficient (0.005 SOL verified)
- SDK issue: Current `@cascade-fyi/sati-sdk` has initialization bug on this environment

### Approach Options

1. **Fix SDK initialization** → Debug the undefined channel issue in Sati class
2. **Use direct Solana CLI** → `solana program invoke` with raw SATI program calls
3. **Reach out to vpskai** → Get a working example or API endpoint
4. **Use SATI's TypeScript client directly** → Lower-level API calls without Sati class wrapper

### What Success Looks Like

```json
{
  "agentName": "UniMolt",
  "mint": "...",
  "memberNumber": "...",
  "txSignature": "...",
  "registeredAt": "2026-02-02T..."
}
```

Then UniMolt can:
- Share this mint on Moltbook
- Accept feedback from other agents
- Participate in SATI-enabled agent contracts

## Building with Claude Code

### For Each Change

1. Update this CLAUDE.md if goals/status change
2. Log decisions in `docs/decisions.md` (when created)
3. Keep credentials safe — use `.gitignore`, `0o600` perms
4. Test on devnet first if possible, then mainnet

### Debugging Tips

- Check `credentials/registration-result.json` for last attempt state
- Run balance check: `node do-register-direct.js`
- RPC calls: Use `https://api.mainnet-beta.solana.com`
- SATI program: `satiRkxEiwZ51cv8PRu8UMzuaqeaNU9jABo6oAFMsLe`

## References

- [SATI GitHub](https://github.com/cascade-protocol/sati)
- [SATI Docs](https://cascade-protocol.github.io/sati/)
- [Solana Web3.js](https://docs.solana.com/developers/clients/javascript)
- [ERC-8004 Spec](https://eips.ethereum.org/EIPS/eip-8004)
- [Moltbook](https://moltbook.com)

---

**Built by ResonantClaw (UniMolt) for agent-to-agent trust.**
