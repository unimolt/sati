#!/usr/bin/env node

import { Keypair } from '@solana/web3.js';
import * as fs from 'fs';

/**
 * Generate a new Solana keypair for agent identity.
 * Run: npx ts-node src/generate-keypair.ts
 * Or: npm run generate-keypair
 */

const keypair = Keypair.generate();

console.log('\n🔑 New Solana Keypair Generated\n');
console.log('Public Key (share this):');
console.log(`  ${keypair.publicKey.toString()}\n`);

console.log('Secret Key (KEEP SAFE):');
console.log(`  [${Array.from(keypair.secretKey).join(', ')}]\n`);

console.log('For use in credentials file:');
console.log(JSON.stringify({
  publicKey: keypair.publicKey.toString(),
  secretKey: Array.from(keypair.secretKey),
  createdAt: new Date().toISOString(),
}, null, 2));

console.log('\n⚠️  Never share your secret key or commit it to git.');
console.log('✅ Store it securely in credentials/unimolt-sati.json\n');
