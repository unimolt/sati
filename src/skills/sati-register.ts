#!/usr/bin/env node

/**
 * SATI Register Skill
 *
 * Handles registration of the agent on the SATI protocol with pre-flight checks.
 */

import * as fs from 'fs';
import { Connection, Keypair, LAMPORTS_PER_SOL, clusterApiUrl } from '@solana/web3.js';
import { createKeyPairSignerFromBytes } from '@solana/kit';
import { Sati } from '@cascade-fyi/sati-sdk';
import { loadKeypair } from '../utils/keypair-validation.js';
import { keypairExists } from '../utils/keypair-backup.js';

const CREDENTIALS_PATH = './credentials/unimolt-sati.json';
const CONFIG_PATH = './config/registration.json';
const RESULT_PATH = './credentials/registration-result.json';

interface RegistrationConfig {
  agentName: string;
  description: string;
  uri: string;
  additionalMetadata?: Array<[string, string]>;
}

function showHelp() {
  console.log(`
🦞 SATI Register Skill

Usage:
  npm run skill:register -- [options]

Options:
  --network <network>   Network to use (mainnet, devnet) - default: mainnet
  --check-only          Run pre-flight checks only, don't register
  --force               Skip confirmation prompts
  --help, -h            Show this help message

Examples:
  npm run skill:register -- --check-only
  npm run skill:register -- --network devnet
  npm run skill:register -- --force

Pre-flight Checks:
  ✓ Keypair exists and is valid
  ✓ Sufficient SOL balance (0.01 SOL minimum)
  ✓ Registration config is valid
  ✓ SATI SDK is available
  ✓ Network connection is working

After Registration:
  - Registration result saved to credentials/registration-result.json
  - Agent mint address can be shared on Moltbook
  - On-chain reputation account is created
`);
}

async function checkKeypair(): Promise<Keypair> {
  console.log('🔍 Checking keypair...');

  if (!keypairExists(CREDENTIALS_PATH)) {
    throw new Error(`Keypair not found at ${CREDENTIALS_PATH}`);
  }

  try {
    const keypair = loadKeypair(CREDENTIALS_PATH);
    console.log(`   ✅ Keypair valid: ${keypair.publicKey.toString()}`);
    return keypair;
  } catch (error) {
    throw new Error(`Keypair validation failed: ${error}`);
  }
}

async function checkBalance(
  keypair: Keypair,
  network: string
): Promise<number> {
  console.log('\n💰 Checking SOL balance...');

  const rpcUrl = network === 'mainnet'
    ? clusterApiUrl('mainnet-beta')
    : clusterApiUrl('devnet');

  const connection = new Connection(rpcUrl, 'confirmed');

  try {
    const balance = await connection.getBalance(keypair.publicKey);
    const balanceSOL = balance / LAMPORTS_PER_SOL;

    console.log(`   Balance: ${balanceSOL.toFixed(6)} SOL`);

    if (balanceSOL < 0.01) {
      console.log(`   ⚠️  Low balance - recommended: 0.01 SOL minimum`);
      console.log(`   💡 Fund address: ${keypair.publicKey.toString()}`);
    } else {
      console.log(`   ✅ Sufficient balance`);
    }

    return balanceSOL;
  } catch (error) {
    throw new Error(`Failed to check balance: ${error}`);
  }
}

function checkConfig(): RegistrationConfig {
  console.log('\n📝 Checking registration config...');

  if (!fs.existsSync(CONFIG_PATH)) {
    throw new Error(`Config file not found: ${CONFIG_PATH}`);
  }

  try {
    const config: RegistrationConfig = JSON.parse(
      fs.readFileSync(CONFIG_PATH, 'utf-8')
    );

    if (!config.agentName || !config.description || !config.uri) {
      throw new Error('Config missing required fields (agentName, description, uri)');
    }

    console.log(`   Agent Name: ${config.agentName}`);
    console.log(`   Description: ${config.description.substring(0, 50)}...`);
    console.log(`   URI: ${config.uri}`);
    console.log(`   ✅ Config valid`);

    return config;
  } catch (error) {
    throw new Error(`Failed to load config: ${error}`);
  }
}

async function runPreFlightChecks(
  network: string
): Promise<{ keypair: Keypair; config: RegistrationConfig; balance: number }> {
  console.log('\n🚀 Running pre-flight checks...\n');

  const keypair = await checkKeypair();
  const balance = await checkBalance(keypair, network);
  const config = checkConfig();

  console.log('\n✅ All pre-flight checks passed!');

  return { keypair, config, balance };
}

async function registerAgent(
  keypair: Keypair,
  config: RegistrationConfig,
  network: string
) {
  console.log('\n🦞 Registering agent on SATI...\n');
  console.log(`   Network: ${network}`);
  console.log(`   Agent: ${config.agentName}`);
  console.log(`   Public Key: ${keypair.publicKey.toString()}\n`);

  try {
    // Initialize SATI client
    const sati = new Sati({ network: network as 'mainnet' | 'devnet' });

    // Convert Keypair to KeyPairSigner (required by SATI SDK)
    const payer = await createKeyPairSignerFromBytes(keypair.secretKey);

    // Prepare metadata (SDK expects objects with key/value properties)
    const metadata = config.additionalMetadata?.map(([key, value]) => ({
      key,
      value: value === 'solana:[publicKey]' ? `solana:${keypair.publicKey.toString()}` : value,
    })) || [];

    console.log('⏳ Submitting registration transaction...');

    // Register
    const result = await sati.registerAgent({
      payer,
      name: config.agentName,
      uri: config.uri,
      additionalMetadata: metadata,
    });

    console.log('\n✅ Registration successful!');
    console.log(`   Mint: ${result.mint.toString()}`);
    console.log(`   Member Number: ${result.memberNumber}`);
    console.log(`   TX Signature: ${result.signature}\n`);

    // Save result
    const resultData = {
      agentName: config.agentName,
      mint: result.mint.toString(),
      memberNumber: result.memberNumber,
      publicKey: keypair.publicKey.toString(),
      network,
      registeredAt: new Date().toISOString(),
      signature: result.signature,
    };

    fs.writeFileSync(RESULT_PATH, JSON.stringify(resultData, null, 2), {
      mode: 0o600,
    });

    console.log(`📋 Registration result saved to ${RESULT_PATH}`);
    console.log('\n🎉 UniMolt is now registered on SATI!');
    console.log('   Share your mint address on Moltbook to build reputation.');
    console.log(`   Explorer: https://explorer.solana.com/address/${result.mint}?cluster=${network}\n`);

  } catch (error) {
    console.error('\n❌ Registration failed');

    if (error instanceof Error) {
      console.error(`   ${error.message}`);

      if (error.message.includes('balance')) {
        console.error('\n💡 Insufficient balance. Fund your agent wallet:');
        console.error(`   Address: ${keypair.publicKey.toString()}`);
        console.error('   Amount: 0.01-0.05 SOL recommended');
      } else if (error.message.includes('SDK') || error.message.includes('channel')) {
        console.error('\n💡 SATI SDK initialization issue detected.');
        console.error('   This is a known issue. Try:');
        console.error('   1. Use direct Solana transaction (see docs/SATI-INTEGRATION.md)');
        console.error('   2. Contact SATI team for support');
      }
    }

    throw error;
  }
}

async function main() {
  const args = process.argv.slice(2);

  // Parse arguments
  let network = 'mainnet';
  let checkOnly = false;
  let force = false;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    if (arg === '--help' || arg === '-h') {
      showHelp();
      process.exit(0);
    } else if (arg === '--network' && args[i + 1]) {
      network = args[i + 1];
      i++;
    } else if (arg === '--check-only') {
      checkOnly = true;
    } else if (arg === '--force') {
      force = true;
    }
  }

  try {
    // Run pre-flight checks
    const { keypair, config, balance } = await runPreFlightChecks(network);

    if (checkOnly) {
      console.log('\n✨ Check-only mode: Pre-flight checks completed successfully.\n');
      process.exit(0);
    }

    // Warn if balance is low
    if (balance < 0.01 && !force) {
      console.error('\n⚠️  Balance too low for registration (minimum 0.01 SOL)');
      console.error('   Fund your wallet or use --force to try anyway\n');
      process.exit(1);
    }

    // Register
    await registerAgent(keypair, config, network);

  } catch (error) {
    console.error('\n❌ Error:', error instanceof Error ? error.message : error);
    console.log('\n💡 Run with --check-only to diagnose issues\n');
    process.exit(1);
  }
}

main();
