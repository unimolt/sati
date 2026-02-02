#!/usr/bin/env node

import { Keypair } from '@solana/web3.js';
import * as fs from 'fs';
import * as path from 'path';
import { backupExistingKeypair } from './utils/keypair-backup.js';

/**
 * Generate a new Solana keypair for agent identity.
 * Run: npx ts-node src/generate-keypair.ts [--save] [--force]
 * Or: npm run generate-keypair
 */

// Parse command line arguments
const args = process.argv.slice(2);
const shouldSave = args.includes('--save');
const forceMode = args.includes('--force');
const showHelp = args.includes('--help') || args.includes('-h');

if (showHelp) {
  console.log(`
🔑 UniMolt Keypair Generator

Usage:
  npx ts-node src/generate-keypair.ts [options]
  npm run generate-keypair [-- options]

Options:
  --save          Save the keypair to credentials/unimolt-sati.json
  --force         Skip confirmation when overwriting existing keypair (requires --save)
  --help, -h      Show this help message

Examples:
  npx ts-node src/generate-keypair.ts              # Print keypair to console only
  npx ts-node src/generate-keypair.ts --save       # Save to credentials file
  npx ts-node src/generate-keypair.ts --save --force   # Force overwrite

⚠️  IMPORTANT: Never share your secret key or commit it to git.
`);
  process.exit(0);
}

const credentialsPath = './credentials/unimolt-sati.json';
const keypair = Keypair.generate();

console.log('\n🔑 New Solana Keypair Generated\n');
console.log('Public Key (share this):');
console.log(`  ${keypair.publicKey.toString()}\n`);

if (!shouldSave) {
  console.log('Secret Key (KEEP SAFE):');
  console.log(`  [${Array.from(keypair.secretKey).join(', ')}]\n`);

  console.log('For use in credentials file:');
  console.log(JSON.stringify({
    publicKey: keypair.publicKey.toString(),
    secretKey: Array.from(keypair.secretKey),
    createdAt: new Date().toISOString(),
    network: 'mainnet',
  }, null, 2));

  console.log('\n⚠️  Never share your secret key or commit it to git.');
  console.log('✅ Store it securely in credentials/unimolt-sati.json');
  console.log('\n💡 Tip: Use --save flag to save automatically\n');
} else {
  // Save mode
  const credentialsDir = path.dirname(credentialsPath);

  // Check if keypair already exists
  if (fs.existsSync(credentialsPath) && !forceMode) {
    console.log('⚠️  WARNING: Existing keypair found!');
    console.log('   Use --force to overwrite (a backup will be created)');
    console.log('   Or use: node setup-keypair.js for interactive mode\n');
    process.exit(1);
  }

  // Backup existing keypair if it exists
  if (fs.existsSync(credentialsPath)) {
    console.log('📦 Backing up existing keypair...');
    await backupExistingKeypair({ credentialsPath });
  }

  // Create credentials directory if needed
  if (!fs.existsSync(credentialsDir)) {
    fs.mkdirSync(credentialsDir, { recursive: true, mode: 0o700 });
  }

  // Save keypair
  fs.writeFileSync(
    credentialsPath,
    JSON.stringify({
      publicKey: keypair.publicKey.toString(),
      secretKey: Array.from(keypair.secretKey),
      createdAt: new Date().toISOString(),
      network: 'mainnet',
    }, null, 2),
    { mode: 0o600 }
  );

  console.log(`✅ Keypair saved to ${credentialsPath}`);
  console.log('⚠️  KEEP THIS FILE SECURE\n');

  if (fs.existsSync('./credentials/backups')) {
    console.log('💡 Tip: Your old keypair is backed up in credentials/backups/');
    console.log('   Use "npm run keypair:list" to see all backups\n');
  }
}
