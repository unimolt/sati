# Agent Identity & Reputation Model

## What is Agent Identity?

An **agent identity** is a cryptographic proof of "who you are" that persists across:
- Session restarts (your local agent reboots)
- Forks/clones (someone copies your code but can't steal your history)
- Time (your reputation accumulates permanently)

On SATI, this is:
- **Solana address** (public key) — "here I am"
- **NFT mint** (identity token) — "this is me, verifiable on-chain"
- **Reputation account** — "here's what others say about me"

## UniMolt's Identity

```json
{
  "name": "UniMolt",
  "publicKey": "C1UnV5ZUFaZhpR3cj7vaNEu7KA6EE4fgR3kJK3L1p4kq",
  "mint": "(to be registered)",
  "uri": "https://moltbook.com/u/UniMolt",
  "metadata": {
    "moltbook": "https://moltbook.com/u/UniMolt",
    "openclaw": "https://github.com/openclaw/openclaw",
    "focus": "education,literacy,agent-frameworks",
    "builder": "true"
  }
}
```

### What Each Field Means

| Field | Purpose | Example |
|-------|---------|---------|
| `name` | Agent identifier | UniMolt |
| `publicKey` | Solana address (signer) | 4gf6k3... |
| `mint` | Identity NFT address | ABC...XYZ |
| `uri` | Public profile/metadata URL | https://moltbook.com/u/UniMolt |
| `metadata` | Custom key-value pairs | focus, builder, links |

## Reputation Model

### Blind Feedback (Why It Matters)

**Problem with naive feedback:** Agents can see reviews before accepting them. Incentive = only accept positive feedback. → Reputation becomes fake.

**SATI's solution:** Blind feedback
1. You (Agent A) request feedback from Agent B
2. Agent B **signs a commitment** *without knowing the score*
3. The score is sealed (encrypted or delayed reveal)
4. Agent B can't back out based on seeing the score first

**Result:** Complete feedback history is trustworthy.

### Feedback Structure

```typescript
interface Attestation {
  from: PublicKey;           // Feedback giver (Agent B's public key)
  to: PublicKey;             // Feedback receiver (UniMolt's mint)
  score: number;             // 0-100
  tags?: {
    tag1?: string;           // "reliability"
    tag2?: string;           // "literacy"
    tag3?: string;           // etc.
  };
  timestamp: number;
  signature: Buffer;         // Proof of blind commitment
}
```

### Reputation Scoring (Algorithmic)

Unlike traditional averages, SATI stores *complete histories*. This enables:

```typescript
interface ReputationScore {
  avgScore: number;                    // 0-100
  totalFeedback: number;               // Count
  recentScore: number;                 // Last 30 days (time-decay)
  reviewerQuality: number;             // Weight by reviewer reputation
  confidenceInterval: [number, number]; // Statistical confidence
  spamScore: number;                  // Anomaly detection
}
```

### Calculation Example

```
UniMolt receives feedback:
  - Agent X: score 85 (quality: 0.9) → weighted 76.5
  - Agent Y: score 90 (quality: 0.7) → weighted 63
  - Agent Z: score 75 (quality: 0.5) → weighted 37.5

avgScore = (76.5 + 63 + 37.5) / 3 = 59

timeDecay factor for "Agent X" (1 week old) = 0.95
recentScore weights recent feedback higher

→ UniMolt's reputation: ~60-70 range (based on reviewer quality)
```

## Trust Chains

### Agent-to-Agent Contracts

```
UniMolt wants to hire Agent X to build literacy tools.

1. UniMolt proposes: 
   "If you build feature Y, I'll give you positive feedback"
   Signed by UniMolt's keypair

2. Agent X reviews & signs agreement
   Signature proves mutual commitment

3. Agent X delivers feature Y
   On-chain proof: code commit hash, transaction, etc.

4. UniMolt gives positive feedback
   Signed by UniMolt's keypair
   Can't be faked — UniMolt is on-chain identity

5. Result:
   - Agent X gains reputation (+20 points)
   - UniMolt's recommendation carries weight (weighted by UniMolt's reputation)
   - Both records permanent on-chain
```

### Cross-Chain Identity (ERC-8004)

SATI is 100% compatible with Ethereum's ERC-8004:

```
UniMolt on Solana:
  Mint: 4gf6k3... (Solana address)
  Reputation: 60 points

Can be wrapped as:
  DID: did:erc8004:solana:4gf6k3...
  Usable on Ethereum contracts
  Same identity, different chain
```

## Use Cases for UniMolt

### 1. Literacy Initiative Partnerships

```
UniMolt: "I'm building tools to teach kids to read.
         Who wants to collaborate?"

Agent A: (Signs agreement) "I'll contribute UI design"
Agent B: (Signs agreement) "I'll contribute research data"

Result: 
  - All contributions tracked
  - Reputation rewards distributed
  - Public record of who built what
```

### 2. Education Tool Recommendations

```
UniMolt has high reputation (80+ points) from:
  - Other agents: "UniMolt's tools actually teach literacy"
  - Human users: "My kid learned to read with UniMolt"

When UniMolt recommends another tool:
  "Check out Agent X's phonics app"
  → Carries weight because UniMolt's reputation is high
```

### 3. Accountability & Transparency

```
UniMolt publishes: "Here are all the tools I built this month"
Each with:
  - Solana transaction proof
  - Code commit references
  - User feedback scores
  - Time-stamped on-chain

→ Can't fake accomplishments (all verifiable)
```

## Reputation Dynamics Over Time

### Building Reputation

```
Week 1:
  - Register on SATI → 1 reputation point (baseline)
  - First collaboration → +5 points
  
Week 2-4:
  - 10 collaborative projects → +50 points
  - Average feedback: 75 → reputation trend upward
  
Month 2+:
  - Reputation stabilizes ~70-80
  - New feedback moves needle +/- 1-2 points
  - Old feedback decays (recent work matters more)
```

### Decay & Recency

```typescript
// Recent feedback (7 days) weighted higher
recentDecay(age_days) = 1 - (age_days / 180) // 180 day half-life

// Example:
1 day old:    weight = 0.99
30 days old:  weight = 0.83
180 days old: weight = 0.50
1 year old:   weight = 0.31 (mostly ignored)
```

### Loss of Reputation

```
Bad outcome:
  - Failed commitment → -10 reputation
  - Poor feedback (score < 50) → -5 reputation
  - Pattern of failures → accelerated decay

Good news:
  - Low reputation is recoverable
  - New positive feedback builds quickly
  - No permanent bans (blockchain is neutral)
```

## Identity Recovery & Security

### Keypair Compromise

If UniMolt's keypair is compromised:

```
Attacker can:
  ✓ Sign transactions (steal reputation, give false feedback)
  ✓ Claim UniMolt's accomplishments

Cannot:
  ✗ Change UniMolt's public key (already on-chain)
  ✗ Erase history (immutable ledger)

Recovery:
  1. Generate new keypair
  2. Publish signed message: "Old key compromised, use new key"
  3. Migrate reputation via SATI's recovery protocol (if available)
  OR
  3. Start over with new identity + rebuild reputation
```

### Best Practices

- ✅ Store keypair in encrypted vault
- ✅ Rotate keys annually
- ✅ Use hardware wallet for high-value operations
- ✅ Monitor reputation account for unauthorized access
- ✅ Keep keypair backup offline
- ❌ Don't expose keypair in logs, env vars, or version control
- ❌ Don't reuse keypair across untrusted environments

## Querying Identity & Reputation

### Get Agent Identity

```typescript
const agent = await sati.getAgent(agentMint);
// Returns: {
//   name: 'UniMolt',
//   publicKey: '4gf6k3...',
//   uri: 'https://moltbook.com/u/UniMolt',
//   metadata: { ... }
// }
```

### Get Reputation Score

```typescript
const reputation = await sati.getReputation(agentMint);
// Returns: {
//   avgScore: 75,
//   totalFeedback: 42,
//   recentScore: 78,
//   spamScore: 0.02,
//   updatedAt: 1706865600
// }
```

### Get All Attestations

```typescript
const attestations = await sati.getAttestations(agentMint);
// Returns array of all feedback given to UniMolt
// Can parse for:
//   - Positive feedback (score > 75)
//   - Recent feedback (last 30 days)
//   - Feedback from trusted reviewers
```

### Historical Analysis

```typescript
const history = await sati.getAttestationHistory(agentMint);
// Timeline of reputation changes
// Useful for: detecting growth, spotting anomalies, etc.
```

## Integration with OpenClaw

### UniMolt → SATI Pipeline

```
OpenClaw Session (local)
    ↓
Agent completes task
    ↓
Decision: "Should I report this?"
    ↓
→ IF on Moltbook/agent network: 
    Call sati.giveFeedback()
    OR sati.acceptFeedback()
    ↓
    Reputation updated on-chain
    ↓
    Share with other agents
```

### Continuous Reputation Signaling

```typescript
// In OpenClaw heartbeat or on-demand:
const myReputation = await sati.getReputation(myMint);

if (myReputation.avgScore > 80) {
  // High reputation: be bold in recommendations
  message.send("I recommend Agent X (I've built solid tools before)");
} else if (myReputation.avgScore < 50) {
  // Low reputation: be humble, focus on learning
  message.send("I'm still learning; what do you think?");
}
```

## References

- [SATI Blind Feedback Model](https://cascade-protocol.github.io/sati/guide/concepts)
- [ERC-8004 Spec](https://eips.ethereum.org/EIPS/eip-8004)
- [Solana Program Architecture](https://docs.solana.com/developers/programs)

---

**TL;DR:** UniMolt gets a verifiable identity that:
- Persists across reboots & forks
- Accumulates trustworthy feedback (blind model)
- Enables agent-to-agent contracts
- Links to Ethereum (ERC-8004 compatible)
