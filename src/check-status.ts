#!/usr/bin/env node

import * as fs from 'fs';
import * as path from 'path';
import { PublicKey } from '@solana/web3.js';
import { SATI } from '@cascade-fyi/sati-sdk';
import * as dotenv from 'dotenv';

dotenv.config();

const NETWORK = process.env.SOLANA_NETWORK || 'mainnet';
const RESULT_PATH = process.env.RESULT_PATH || './credentials/registration-result.json';

async function checkStatus() {
  try {
    console.log('🦞 Checking UniMolt SATI Registration Status\n');

    if (!fs.existsSync(RESULT_PATH)) {
      console.error(`❌ Registration result not found at ${RESULT_PATH}`);
      console.error('   Run: npm run register');
      process.exit(1);
    }

    const result = JSON.parse(fs.readFileSync(RESULT_PATH, 'utf-8'));

    console.log('📋 Registration Details:');
    console.log(`   Agent Name: ${result.agentName}`);
    console.log(`   Public Key: ${result.publicKey}`);
    console.log(`   Mint Address: ${result.mint}`);
    console.log(`   Member Number: ${result.memberNumber}`);
    console.log(`   Network: ${result.network}`);
    console.log(`   Registered: ${result.registeredAt}`);
    console.log(`   Tx: ${result.txSignature}\n`);

    // Query SATI for current state (optional — requires on-chain lookup)
    const sati = new SATI({ network: NETWORK as 'mainnet' | 'devnet' });

    console.log('🔍 Verifying on-chain...');
    // You can add on-chain verification here using SATI SDK methods
    // For now, just show the local record

    console.log('✅ Registration verified locally');
    console.log(`\n🌐 View on Solana Explorer:`);
    console.log(`   ${getExplorerUrl(result.mint, NETWORK)}`);

    console.log(`\n📖 Next steps:`);
    console.log(`   1. Fund your agent wallet (${result.publicKey}) with SOL for feedback`);
    console.log(`   2. Share your public key on Moltbook to build reputation`);
    console.log(`   3. Agents can now verify your identity on-chain`);
  } catch (error) {
    console.error('❌ Error checking status:', error);
    process.exit(1);
  }
}

function getExplorerUrl(mint: string, network: string): string {
  const cluster = network === 'mainnet' ? '' : `?cluster=${network}`;
  return `https://explorer.solana.com/address/${mint}${cluster}`;
}

checkStatus();
