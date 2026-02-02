#!/usr/bin/env node

import * as path from 'path';
import {
  backupExistingKeypair,
  displayBackups,
  restoreBackup,
  getKeypairInfo,
} from '../utils/keypair-backup.js';
import {
  validateKeypairFile,
  displayValidationResult,
} from '../utils/keypair-validation.js';

/**
 * Keypair Management CLI
 *
 * Commands:
 *   backup    - Backup current keypair
 *   list      - List all backups
 *   restore   - Restore from backup
 *   info      - Display keypair info (without secret key)
 *   validate  - Validate keypair file
 */

const CREDENTIALS_PATH = './credentials/unimolt-sati.json';
const BACKUP_DIR = './credentials/backups';

function showHelp() {
  console.log(`
🔑 UniMolt Keypair Management

Usage:
  npm run keypair:backup                 Backup current keypair
  npm run keypair:list                   List all backups
  npm run keypair:restore <file>         Restore from backup
  npm run keypair:info                   Show keypair info
  npm run keypair:validate               Validate current keypair

Commands:
  backup              Create timestamped backup of current keypair
  list                Display all backup files with details
  restore <file>      Restore keypair from specified backup file
  info                Display public key and metadata (no secret key)
  validate            Check keypair integrity and format
  help                Show this help message

Examples:
  npm run keypair:backup
  npm run keypair:list
  npm run keypair:restore credentials/backups/unimolt-sati-2026-02-02T04-27-16Z.json
  npm run keypair:info
  npm run keypair:validate

⚠️  IMPORTANT: All operations involving secret keys require secure file permissions.
`);
}

async function handleBackup() {
  console.log('\n📦 Backing up current keypair...\n');

  const backupPath = await backupExistingKeypair({
    credentialsPath: CREDENTIALS_PATH,
    backupDir: BACKUP_DIR,
  });

  if (!backupPath) {
    console.error('\n❌ No keypair found to backup');
    console.log(`   Expected at: ${CREDENTIALS_PATH}\n`);
    process.exit(1);
  }

  console.log('\n💡 Use "npm run keypair:list" to see all backups\n');
}

async function handleList() {
  console.log('\n📋 Listing keypair backups...\n');
  await displayBackups(BACKUP_DIR);
}

async function handleRestore(backupFile: string) {
  if (!backupFile) {
    console.error('\n❌ Error: Backup file not specified');
    console.log('   Usage: npm run keypair:restore <backup-file>');
    console.log('\n   Use "npm run keypair:list" to see available backups\n');
    process.exit(1);
  }

  console.log('\n🔄 Restoring keypair from backup...\n');

  try {
    await restoreBackup(backupFile, CREDENTIALS_PATH);
    console.log('\n💡 Tip: Use "npm run keypair:validate" to verify the restored keypair\n');
  } catch (error) {
    console.error(`\n❌ Restore failed: ${error instanceof Error ? error.message : error}\n`);
    process.exit(1);
  }
}

async function handleInfo() {
  console.log('\n📋 Keypair Information\n');

  const info = await getKeypairInfo(CREDENTIALS_PATH);

  if (!info) {
    console.error('❌ No keypair found');
    console.log(`   Expected at: ${CREDENTIALS_PATH}`);
    console.log('\n💡 Tip: Run "node setup-keypair.js" to generate a new keypair\n');
    process.exit(1);
  }

  console.log(`File: ${CREDENTIALS_PATH}`);
  console.log(`Public Key: ${info.publicKey}`);
  console.log(`Network: ${info.network || 'unknown'}`);
  console.log(`Created: ${info.createdAt || 'unknown'}`);
  console.log();
}

async function handleValidate() {
  console.log('\n🔍 Validating keypair...\n');

  const result = validateKeypairFile(CREDENTIALS_PATH);
  displayValidationResult(result, CREDENTIALS_PATH);

  if (!result.valid) {
    console.log('\n💡 Tip: If your keypair is corrupted, you can restore from backup');
    console.log('   Run "npm run keypair:list" to see available backups\n');
    process.exit(1);
  }

  console.log();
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

    case 'info':
      await handleInfo();
      break;

    case 'validate':
      await handleValidate();
      break;

    default:
      console.error(`\n❌ Unknown command: ${command}`);
      console.log('   Run "npm run keypair:help" for usage information\n');
      process.exit(1);
  }
}

main().catch(error => {
  console.error('\n❌ Error:', error.message);
  process.exit(1);
});
