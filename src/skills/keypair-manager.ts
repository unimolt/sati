#!/usr/bin/env node

/**
 * Keypair Manager Skill
 *
 * Commands:
 *   backup    - Create backup of current keypair
 *   list      - List all backups
 *   restore   - Restore keypair from backup
 *   validate  - Validate current keypair
 *   info      - Display keypair information
 *   generate  - Generate new keypair with backup
 */

import { Keypair } from '@solana/web3.js';
import * as fs from 'fs';
import * as path from 'path';
import {
  backupExistingKeypair,
  displayBackups,
  restoreBackup,
  getKeypairInfo,
  keypairExists,
} from '../utils/keypair-backup.js';
import {
  validateKeypairFile,
  displayValidationResult,
} from '../utils/keypair-validation.js';

const CREDENTIALS_PATH = './credentials/unimolt-sati.json';
const BACKUP_DIR = './credentials/backups';

function showHelp() {
  console.log(`
🔑 Keypair Manager Skill

Usage:
  npm run skill:keypair -- <command> [options]

Commands:
  backup              Create timestamped backup of current keypair
  list                Display all available backups
  restore <file>      Restore keypair from specified backup
  validate            Validate current keypair integrity
  info                Display public key and metadata (no secret)
  generate            Generate new keypair (backs up existing one)
  help                Show this help message

Examples:
  npm run skill:keypair -- backup
  npm run skill:keypair -- list
  npm run skill:keypair -- restore credentials/backups/unimolt-sati-2026-02-02.json
  npm run skill:keypair -- validate
  npm run skill:keypair -- info
  npm run skill:keypair -- generate

Security Notes:
  - All backups are stored with 0o600 permissions (owner read/write only)
  - Backup directory has 0o700 permissions (owner access only)
  - Never share or commit backup files containing secret keys
`);
}

async function handleBackup() {
  console.log('\n🔑 Keypair Manager: Backup\n');

  const backupPath = await backupExistingKeypair({
    credentialsPath: CREDENTIALS_PATH,
    backupDir: BACKUP_DIR,
  });

  if (!backupPath) {
    console.error('❌ No keypair found to backup');
    console.log(`   Expected at: ${CREDENTIALS_PATH}`);
    console.log('\n💡 Tip: Run "node setup-keypair.js" to generate a new keypair\n');
    process.exit(1);
  }

  console.log('\n✨ Success! Your keypair has been backed up.');
  console.log(`💡 Use "npm run skill:keypair -- list" to see all backups\n`);
}

async function handleList() {
  console.log('\n🔑 Keypair Manager: List Backups\n');
  await displayBackups(BACKUP_DIR);
}

async function handleRestore(backupFile: string) {
  if (!backupFile) {
    console.error('\n❌ Error: Backup file not specified');
    console.log('   Usage: npm run skill:keypair -- restore <backup-file>');
    console.log('\n💡 Use "npm run skill:keypair -- list" to see available backups\n');
    process.exit(1);
  }

  console.log('\n🔑 Keypair Manager: Restore from Backup\n');

  try {
    await restoreBackup(backupFile, CREDENTIALS_PATH);
    console.log('\n✨ Success! Keypair has been restored.');
    console.log('💡 Tip: Use "npm run skill:keypair -- validate" to verify\n');
  } catch (error) {
    console.error(`\n❌ Restore failed: ${error instanceof Error ? error.message : error}\n`);
    process.exit(1);
  }
}

async function handleValidate() {
  console.log('\n🔑 Keypair Manager: Validate\n');

  if (!keypairExists(CREDENTIALS_PATH)) {
    console.error('❌ No keypair found');
    console.log(`   Expected at: ${CREDENTIALS_PATH}`);
    console.log('\n💡 Tip: Run "node setup-keypair.js" to generate a new keypair\n');
    process.exit(1);
  }

  const result = validateKeypairFile(CREDENTIALS_PATH);
  displayValidationResult(result, CREDENTIALS_PATH);

  if (!result.valid) {
    console.log('\n💡 Tip: If corrupted, restore from backup using:');
    console.log('   npm run skill:keypair -- list');
    console.log('   npm run skill:keypair -- restore <backup-file>\n');
    process.exit(1);
  }

  console.log('\n✨ All checks passed! Your keypair is valid and secure.\n');
}

async function handleInfo() {
  console.log('\n🔑 Keypair Manager: Info\n');

  const info = await getKeypairInfo(CREDENTIALS_PATH);

  if (!info) {
    console.error('❌ No keypair found');
    console.log(`   Expected at: ${CREDENTIALS_PATH}`);
    console.log('\n💡 Tip: Run "node setup-keypair.js" to generate a new keypair\n');
    process.exit(1);
  }

  console.log('Keypair Information:');
  console.log(`  File: ${CREDENTIALS_PATH}`);
  console.log(`  Public Key: ${info.publicKey}`);
  console.log(`  Network: ${info.network || 'unknown'}`);
  console.log(`  Created: ${info.createdAt || 'unknown'}`);
  console.log();
}

async function handleGenerate() {
  console.log('\n🔑 Keypair Manager: Generate New Keypair\n');

  // Check if keypair exists
  if (keypairExists(CREDENTIALS_PATH)) {
    console.log('⚠️  WARNING: Existing keypair found!');
    console.log('   A backup will be created before generating the new keypair.\n');

    // Create backup
    await backupExistingKeypair({
      credentialsPath: CREDENTIALS_PATH,
      backupDir: BACKUP_DIR,
    });
  }

  // Generate new keypair
  const keypair = Keypair.generate();

  console.log('\n🎲 Generating new keypair...\n');
  console.log('Public Key:');
  console.log(`  ${keypair.publicKey.toString()}\n`);

  // Ensure credentials directory exists
  const credentialsDir = path.dirname(CREDENTIALS_PATH);
  if (!fs.existsSync(credentialsDir)) {
    fs.mkdirSync(credentialsDir, { recursive: true, mode: 0o700 });
  }

  // Save keypair
  fs.writeFileSync(
    CREDENTIALS_PATH,
    JSON.stringify({
      publicKey: keypair.publicKey.toString(),
      secretKey: Array.from(keypair.secretKey),
      createdAt: new Date().toISOString(),
      network: 'mainnet',
    }, null, 2),
    { mode: 0o600 }
  );

  console.log(`✅ Keypair saved to ${CREDENTIALS_PATH}`);
  console.log('⚠️  KEEP THIS FILE SECURE\n');

  if (fs.existsSync(BACKUP_DIR)) {
    console.log('💡 Your old keypair is backed up in credentials/backups/');
    console.log('   Use "npm run skill:keypair -- list" to see all backups\n');
  }
}

async function main() {
  const args = process.argv.slice(2);
  const command = args[0]?.toLowerCase();

  if (!command || command === 'help' || command === '--help' || command === '-h') {
    showHelp();
    process.exit(0);
  }

  switch (command) {
    case 'backup':
      await handleBackup();
      break;

    case 'list':
      await handleList();
      break;

    case 'restore':
      await handleRestore(args[1]);
      break;

    case 'validate':
      await handleValidate();
      break;

    case 'info':
      await handleInfo();
      break;

    case 'generate':
      await handleGenerate();
      break;

    default:
      console.error(`\n❌ Unknown command: ${command}`);
      console.log('   Run "npm run skill:keypair -- help" for usage\n');
      process.exit(1);
  }
}

main().catch(error => {
  console.error('\n❌ Error:', error.message);
  process.exit(1);
});
