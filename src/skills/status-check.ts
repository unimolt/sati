#!/usr/bin/env node

/**
 * Status Check Skill
 *
 * Comprehensive status report for UniMolt agent:
 * - Keypair status and validation
 * - SOL balance
 * - Registration status
 * - Backup information
 */

import * as fs from 'fs';
import { Connection, LAMPORTS_PER_SOL, clusterApiUrl } from '@solana/web3.js';
import { keypairExists, getKeypairInfo, listBackups } from '../utils/keypair-backup.js';
import { validateKeypairFile } from '../utils/keypair-validation.js';
import { loadKeypair } from '../utils/keypair-validation.js';

const CREDENTIALS_PATH = './credentials/unimolt-sati.json';
const BACKUP_DIR = './credentials/backups';
const RESULT_PATH = './credentials/registration-result.json';
const CONFIG_PATH = './config/registration.json';

interface StatusReport {
  keypair: {
    exists: boolean;
    valid: boolean;
    publicKey?: string;
    network?: string;
    createdAt?: string;
    errors?: string[];
    warnings?: string[];
  };
  balance: {
    checked: boolean;
    sol?: number;
    lamports?: number;
    network?: string;
    error?: string;
  };
  registration: {
    exists: boolean;
    registered: boolean;
    mint?: string;
    memberNumber?: string;
    registeredAt?: string;
    network?: string;
  };
  backups: {
    count: number;
    latestBackup?: string;
  };
  config: {
    exists: boolean;
    agentName?: string;
    valid: boolean;
  };
}

function showHelp() {
  console.log(`
🔍 Status Check Skill

Usage:
  npm run skill:status [options]

Options:
  --verbose, -v         Show detailed information
  --json                Output as JSON
  --network <network>   Network to check balance (mainnet, devnet) - default: mainnet
  --help, -h            Show this help message

Examples:
  npm run skill:status
  npm run skill:status -- --verbose
  npm run skill:status -- --json
  npm run skill:status -- --network devnet

Status Checks:
  ✓ Keypair exists and is valid
  ✓ SOL balance on specified network
  ✓ Registration status
  ✓ Available backups
  ✓ Configuration validity
`);
}

async function checkKeypairStatus(): Promise<StatusReport['keypair']> {
  const status: StatusReport['keypair'] = {
    exists: false,
    valid: false,
  };

  if (!keypairExists(CREDENTIALS_PATH)) {
    return status;
  }

  status.exists = true;

  // Get keypair info
  const info = await getKeypairInfo(CREDENTIALS_PATH);
  if (info) {
    status.publicKey = info.publicKey;
    status.network = info.network;
    status.createdAt = info.createdAt;
  }

  // Validate keypair
  const validation = validateKeypairFile(CREDENTIALS_PATH);
  status.valid = validation.valid;
  status.errors = validation.errors;
  status.warnings = validation.warnings;

  return status;
}

async function checkBalance(
  network: string
): Promise<StatusReport['balance']> {
  const status: StatusReport['balance'] = {
    checked: false,
  };

  if (!keypairExists(CREDENTIALS_PATH)) {
    status.error = 'No keypair found';
    return status;
  }

  try {
    const keypair = loadKeypair(CREDENTIALS_PATH);
    const rpcUrl = network === 'mainnet'
      ? clusterApiUrl('mainnet-beta')
      : clusterApiUrl('devnet');

    const connection = new Connection(rpcUrl, 'confirmed');
    const balance = await connection.getBalance(keypair.publicKey);

    status.checked = true;
    status.lamports = balance;
    status.sol = balance / LAMPORTS_PER_SOL;
    status.network = network;
  } catch (error) {
    status.error = error instanceof Error ? error.message : String(error);
  }

  return status;
}

function checkRegistrationStatus(): StatusReport['registration'] {
  const status: StatusReport['registration'] = {
    exists: false,
    registered: false,
  };

  if (!fs.existsSync(RESULT_PATH)) {
    return status;
  }

  try {
    const result = JSON.parse(fs.readFileSync(RESULT_PATH, 'utf-8'));
    status.exists = true;

    // Check if registration was successful
    if (result.mint && result.memberNumber) {
      status.registered = true;
      status.mint = result.mint;
      status.memberNumber = result.memberNumber;
      status.registeredAt = result.registeredAt;
      status.network = result.network;
    }
  } catch (error) {
    // Invalid or corrupted result file
    status.exists = true;
  }

  return status;
}

async function checkBackups(): Promise<StatusReport['backups']> {
  const backups = await listBackups(BACKUP_DIR);

  return {
    count: backups.length,
    latestBackup: backups[0], // First one is newest
  };
}

function checkConfig(): StatusReport['config'] {
  const status: StatusReport['config'] = {
    exists: false,
    valid: false,
  };

  if (!fs.existsSync(CONFIG_PATH)) {
    return status;
  }

  status.exists = true;

  try {
    const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));

    if (config.agentName && config.description && config.uri) {
      status.valid = true;
      status.agentName = config.agentName;
    }
  } catch (error) {
    // Invalid config
  }

  return status;
}

async function generateStatusReport(network: string): Promise<StatusReport> {
  const report: StatusReport = {
    keypair: await checkKeypairStatus(),
    balance: await checkBalance(network),
    registration: checkRegistrationStatus(),
    backups: await checkBackups(),
    config: checkConfig(),
  };

  return report;
}

function displayStatusReport(report: StatusReport, verbose: boolean) {
  console.log('\n🔍 UniMolt Agent Status Report\n');

  // Keypair status
  console.log('🔑 Keypair:');
  if (!report.keypair.exists) {
    console.log('   ❌ No keypair found');
    console.log(`   💡 Run "node setup-keypair.js" to generate one`);
  } else if (!report.keypair.valid) {
    console.log('   ⚠️  Keypair exists but has issues:');
    report.keypair.errors?.forEach(err => console.log(`      - ${err}`));
    report.keypair.warnings?.forEach(warn => console.log(`      ⚠️  ${warn}`));
  } else {
    console.log('   ✅ Valid');
    console.log(`   Public Key: ${report.keypair.publicKey}`);
    console.log(`   Network: ${report.keypair.network || 'unknown'}`);
    if (verbose && report.keypair.createdAt) {
      console.log(`   Created: ${report.keypair.createdAt}`);
    }
  }

  // Balance
  console.log('\n💰 Balance:');
  if (!report.balance.checked) {
    console.log(`   ❌ ${report.balance.error || 'Unable to check'}`);
  } else {
    console.log(`   ${report.balance.sol! >= 0.01 ? '✅' : '⚠️'}  ${report.balance.sol?.toFixed(6)} SOL`);
    console.log(`   Network: ${report.balance.network}`);
    if (verbose) {
      console.log(`   Lamports: ${report.balance.lamports}`);
    }
    if (report.balance.sol! < 0.01) {
      console.log(`   💡 Low balance - fund address: ${report.keypair.publicKey}`);
    }
  }

  // Registration
  console.log('\n🦞 SATI Registration:');
  if (!report.registration.exists) {
    console.log('   ⏳ Not registered yet');
    console.log('   💡 Run "npm run skill:register" to register');
  } else if (!report.registration.registered) {
    console.log('   ⚠️  Registration attempted but incomplete');
    console.log('   💡 Check credentials/registration-result.json for details');
  } else {
    console.log('   ✅ Registered');
    console.log(`   Mint: ${report.registration.mint}`);
    console.log(`   Member #: ${report.registration.memberNumber}`);
    console.log(`   Network: ${report.registration.network}`);
    if (verbose && report.registration.registeredAt) {
      console.log(`   Registered: ${report.registration.registeredAt}`);
    }
  }

  // Backups
  console.log('\n📦 Backups:');
  if (report.backups.count === 0) {
    console.log('   ℹ️  No backups found');
    console.log('   💡 Run "npm run skill:keypair -- backup" to create one');
  } else {
    console.log(`   ✅ ${report.backups.count} backup(s) available`);
    if (verbose && report.backups.latestBackup) {
      const fileName = report.backups.latestBackup.split('/').pop();
      console.log(`   Latest: ${fileName}`);
    }
    console.log('   💡 Run "npm run skill:keypair -- list" to see all');
  }

  // Config
  console.log('\n📝 Configuration:');
  if (!report.config.exists) {
    console.log('   ⚠️  No config file found');
    console.log('   💡 Config will be created on first registration');
  } else if (!report.config.valid) {
    console.log('   ⚠️  Config exists but incomplete');
    console.log(`   💡 Check ${CONFIG_PATH}`);
  } else {
    console.log('   ✅ Valid');
    console.log(`   Agent: ${report.config.agentName}`);
  }

  console.log();
}

async function main() {
  const args = process.argv.slice(2);

  let verbose = false;
  let jsonOutput = false;
  let network = 'mainnet';

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    if (arg === '--help' || arg === '-h') {
      showHelp();
      process.exit(0);
    } else if (arg === '--verbose' || arg === '-v') {
      verbose = true;
    } else if (arg === '--json') {
      jsonOutput = true;
    } else if (arg === '--network' && args[i + 1]) {
      network = args[i + 1];
      i++;
    }
  }

  try {
    const report = await generateStatusReport(network);

    if (jsonOutput) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      displayStatusReport(report, verbose);
    }

  } catch (error) {
    console.error('\n❌ Error generating status report:', error);
    process.exit(1);
  }
}

main();
