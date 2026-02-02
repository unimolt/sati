import { Keypair } from '@solana/web3.js';
import * as fs from 'fs';
import * as readline from 'readline';

// Parse command line arguments
const args = process.argv.slice(2);
const forceMode = args.includes('--force');
const backupOnly = args.includes('--backup-only');
const help = args.includes('--help') || args.includes('-h');

// Show help
if (help) {
  console.log(`
🔑 UniMolt Keypair Setup

Usage:
  node setup-keypair.js [options]

Options:
  --force         Skip confirmation prompt and overwrite existing keypair
  --backup-only   Create backup of existing keypair without generating new one
  --help, -h      Show this help message

Examples:
  node setup-keypair.js                 # Interactive mode with confirmation
  node setup-keypair.js --force         # Force overwrite (backup is still created)
  node setup-keypair.js --backup-only   # Backup existing keypair only

⚠️  IMPORTANT: Your keypair is your agent's identity. Never share the secret key.
`);
  process.exit(0);
}

const credDir = './credentials';
const backupDir = './credentials/backups';
const credPath = `${credDir}/unimolt-sati.json`;

/**
 * Create backup of existing keypair
 */
function backupExistingKeypair() {
  if (!fs.existsSync(credPath)) {
    console.log('ℹ️  No existing keypair found to backup');
    return null;
  }

  // Ensure backup directory exists
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true, mode: 0o700 });
  }

  // Read existing keypair
  const keypairData = JSON.parse(fs.readFileSync(credPath, 'utf-8'));
  const timestamp = keypairData.createdAt ? new Date(keypairData.createdAt) : new Date();
  const isoString = timestamp.toISOString();
  const fileName = `unimolt-sati-${isoString.replace(/:/g, '-').replace(/\./g, '-')}.json`;
  const backupPath = `${backupDir}/${fileName}`;

  // Write backup
  fs.writeFileSync(backupPath, JSON.stringify(keypairData, null, 2), { mode: 0o600 });

  console.log(`\n✅ Backup created: ${backupPath}`);
  console.log(`   Public Key: ${keypairData.publicKey}`);
  console.log(`   Created: ${keypairData.createdAt || 'unknown'}\n`);

  return backupPath;
}

/**
 * Ask user for confirmation
 */
function askConfirmation(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.toLowerCase().trim() === 'y' || answer.toLowerCase().trim() === 'yes');
    });
  });
}

/**
 * Main function
 */
async function main() {
  // Backup-only mode
  if (backupOnly) {
    console.log('\n🔑 Backup Existing Keypair\n');
    const backupPath = backupExistingKeypair();
    if (!backupPath) {
      console.log('❌ No keypair found to backup');
      process.exit(1);
    }
    process.exit(0);
  }

  // Check if keypair already exists
  const keypairExists = fs.existsSync(credPath);

  if (keypairExists && !forceMode) {
    console.log('\n⚠️  WARNING: Existing keypair found!\n');
    console.log('   This will create a backup and generate a NEW keypair.');
    console.log('   Your old keypair will be saved in credentials/backups/\n');

    const shouldContinue = await askConfirmation('   Continue? (y/n): ');

    if (!shouldContinue) {
      console.log('\n❌ Cancelled. Your existing keypair is safe.\n');
      process.exit(0);
    }
  }

  // Backup existing keypair if it exists
  if (keypairExists) {
    console.log('\n📦 Backing up existing keypair...');
    backupExistingKeypair();
  }

  // Generate new keypair
  console.log('🔑 Generating new UniMolt Solana keypair...\n');
  const keypair = Keypair.generate();

  console.log('Public Key:');
  console.log(`  ${keypair.publicKey.toString()}\n`);

  // Create credentials directory if needed
  if (!fs.existsSync(credDir)) {
    fs.mkdirSync(credDir, { recursive: true, mode: 0o700 });
  }

  // Save keypair
  fs.writeFileSync(
    credPath,
    JSON.stringify({
      publicKey: keypair.publicKey.toString(),
      secretKey: Array.from(keypair.secretKey),
      createdAt: new Date().toISOString(),
      network: 'mainnet',
    }, null, 2),
    { mode: 0o600 }
  );

  console.log(`✅ Keypair saved to ${credPath}`);
  console.log('⚠️  KEEP THIS FILE SECURE\n');

  if (keypairExists) {
    console.log('💡 Tip: Your old keypair is backed up in credentials/backups/');
    console.log('   Use "npm run keypair:list" to see all backups\n');
  }
}

main().catch(error => {
  console.error('\n❌ Error:', error.message);
  process.exit(1);
});
