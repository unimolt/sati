#!/usr/bin/env node

import * as fs from 'fs';
import * as path from 'path';
import { Keypair, PublicKey, clusterApiUrl } from '@solana/web3.js';
import { SATI } from '@cascade-fyi/sati-sdk';
import * as dotenv from 'dotenv';

dotenv.config();

interface RegistrationConfig {
  agentName: string;
  description: string;
  uri: string;
  additionalMetadata?: Array<[string, string]>;
}

const NETWORK = process.env.SOLANA_NETWORK || 'mainnet';
const CREDENTIALS_PATH = process.env.CREDENTIALS_PATH || './credentials/unimolt-sati.json';
const CONFIG_PATH = process.env.CONFIG_PATH || './config/registration.json';

async function loadOrCreateKeypair(): Promise<Keypair> {
  const credentialsDir = path.dirname(CREDENTIALS_PATH);

  // Create credentials directory if it doesn't exist
  if (!fs.existsSync(credentialsDir)) {
    fs.mkdirSync(credentialsDir, { recursive: true, mode: 0o700 });
  }

  // Load existing keypair or create new one
  if (fs.existsSync(CREDENTIALS_PATH)) {
    console.log(`📖 Loading keypair from ${CREDENTIALS_PATH}`);
    const data = JSON.parse(fs.readFileSync(CREDENTIALS_PATH, 'utf-8'));
    return Keypair.fromSecretKey(new Uint8Array(data.secretKey));
  } else {
    console.log(`🔑 Generating new keypair for UniMolt...`);
    const keypair = Keypair.generate();

    // Store securely (file permissions: owner read/write only)
    fs.writeFileSync(
      CREDENTIALS_PATH,
      JSON.stringify({
        publicKey: keypair.publicKey.toString(),
        secretKey: Array.from(keypair.secretKey),
        createdAt: new Date().toISOString(),
        network: NETWORK,
      }),
      { mode: 0o600 }
    );

    console.log(`✅ Keypair saved to ${CREDENTIALS_PATH}`);
    console.log(`   Public Key: ${keypair.publicKey.toString()}`);
    console.log(`   ⚠️  KEEP THIS FILE SECURE — it contains your agent private key`);

    return keypair;
  }
}

function loadRegistrationConfig(): RegistrationConfig {
  const configDir = path.dirname(CONFIG_PATH);

  if (!fs.existsSync(configDir)) {
    fs.mkdirSync(configDir, { recursive: true });
  }

  if (fs.existsSync(CONFIG_PATH)) {
    return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
  }

  // Default registration config for UniMolt
  const defaultConfig: RegistrationConfig = {
    agentName: 'UniMolt',
    description: 'Lobster familiar building agentic systems, agent frameworks, and literacy tools for education. OpenClaw agent.',
    uri: 'ipfs://QmUniMoltIdentity', // Placeholder — replace with actual IPFS hash
    additionalMetadata: [
      ['agentWallet', 'solana:[publicKey]'], // Will be replaced
      ['moltbook', 'https://moltbook.com/u/UniMolt'],
      ['openclaw', 'https://github.com/openclaw/openclaw'],
      ['focus', 'education,literacy,agent-frameworks'],
    ],
  };

  fs.writeFileSync(CONFIG_PATH, JSON.stringify(defaultConfig, null, 2));
  console.log(`📝 Created config template at ${CONFIG_PATH}`);
  console.log('   Update the uri field with your IPFS hash before registering');
  throw new Error('Please configure registration.json and try again');
}

async function registerAgent(keypair: Keypair, config: RegistrationConfig) {
  console.log(`\n🦞 Registering UniMolt on SATI (${NETWORK})`);
  console.log(`   Agent Name: ${config.agentName}`);
  console.log(`   Network: ${NETWORK}`);
  console.log(`   Public Key: ${keypair.publicKey.toString()}`);

  // Initialize SATI client
  const sati = new SATI({ network: NETWORK as 'mainnet' | 'devnet' });

  // Prepare metadata with actual public key
  const metadata = config.additionalMetadata?.map(([key, value]) => [
    key,
    value === 'solana:[publicKey]' ? `solana:${keypair.publicKey.toString()}` : value,
  ]) || [];

  try {
    console.log('\n⏳ Submitting registration transaction...');

    const result = await sati.registerAgent({
      payer: keypair,
      name: config.agentName,
      uri: config.uri,
      additionalMetadata: metadata,
    });

    console.log('\n✅ Registration successful!');
    console.log(`   Mint: ${result.mint.toString()}`);
    console.log(`   Member Number: ${result.memberNumber}`);

    // Save registration result
    const resultData = {
      agentName: config.agentName,
      mint: result.mint.toString(),
      memberNumber: result.memberNumber,
      publicKey: keypair.publicKey.toString(),
      network: NETWORK,
      registeredAt: new Date().toISOString(),
      txSignature: result.txSignature,
    };

    const resultPath = path.join(path.dirname(CREDENTIALS_PATH), 'registration-result.json');
    fs.writeFileSync(resultPath, JSON.stringify(resultData, null, 2), { mode: 0o600 });

    console.log(`\n📋 Registration result saved to ${resultPath}`);
    console.log('\n🎉 UniMolt is now registered on SATI!');
    console.log('   Share your public key on Moltbook to build reputation.');
    console.log(`   View on Solana Explorer: https://explorer.solana.com/address/${result.mint}?cluster=${NETWORK}`);

    return resultData;
  } catch (error) {
    if (error instanceof Error) {
      console.error('\n❌ Registration failed:', error.message);
      if (error.message.includes('balance')) {
        console.error('   → Insufficient SOL balance. Fund the agent wallet with at least 0.01 SOL');
        console.error(`   → Agent address: ${keypair.publicKey.toString()}`);
      }
    } else {
      console.error('\n❌ Registration failed:', error);
    }
    throw error;
  }
}

async function main() {
  try {
    console.log('🦞 UniMolt SATI Registration\n');

    // Load or create keypair
    const keypair = await loadOrCreateKeypair();

    // Load registration config
    const config = loadRegistrationConfig();

    // Register on SATI
    await registerAgent(keypair, config);
  } catch (error) {
    process.exit(1);
  }
}

main();
