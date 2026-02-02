import * as fs from 'fs';
import * as path from 'path';

export interface KeypairBackupOptions {
  credentialsPath?: string;
  backupDir?: string;
  force?: boolean;
}

interface KeypairData {
  publicKey: string;
  secretKey: number[];
  createdAt: string;
  network?: string;
}

const DEFAULT_CREDENTIALS_PATH = './credentials/unimolt-sati.json';
const DEFAULT_BACKUP_DIR = './credentials/backups';

/**
 * Get the backup path for a given timestamp
 */
export function getBackupPath(timestamp: Date, backupDir: string = DEFAULT_BACKUP_DIR): string {
  // Format: unimolt-sati-2026-02-02T04-27-16Z.json
  const isoString = timestamp.toISOString();
  const fileName = `unimolt-sati-${isoString.replace(/:/g, '-').replace(/\./g, '-')}.json`;
  return path.join(backupDir, fileName);
}

/**
 * Create backup directory if it doesn't exist
 */
function ensureBackupDir(backupDir: string): void {
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true, mode: 0o700 });
  }
}

/**
 * Backup existing keypair to timestamped file
 * @returns Path to backup file, or null if no keypair exists
 */
export async function backupExistingKeypair(
  options: KeypairBackupOptions = {}
): Promise<string | null> {
  const credentialsPath = options.credentialsPath || DEFAULT_CREDENTIALS_PATH;
  const backupDir = options.backupDir || DEFAULT_BACKUP_DIR;

  // Check if credentials file exists
  if (!fs.existsSync(credentialsPath)) {
    console.log('ℹ️  No existing keypair found to backup');
    return null;
  }

  // Ensure backup directory exists with secure permissions
  ensureBackupDir(backupDir);

  // Read existing keypair
  const keypairData: KeypairData = JSON.parse(fs.readFileSync(credentialsPath, 'utf-8'));

  // Use createdAt from keypair data, or current time if not available
  const timestamp = keypairData.createdAt ? new Date(keypairData.createdAt) : new Date();
  const backupPath = getBackupPath(timestamp, backupDir);

  // Write backup with secure permissions
  fs.writeFileSync(backupPath, JSON.stringify(keypairData, null, 2), { mode: 0o600 });

  console.log(`✅ Keypair backed up to: ${backupPath}`);
  console.log(`   Public Key: ${keypairData.publicKey}`);
  console.log(`   Created: ${keypairData.createdAt || 'unknown'}`);

  return backupPath;
}

/**
 * List all backups, sorted by timestamp (newest first)
 */
export async function listBackups(backupDir: string = DEFAULT_BACKUP_DIR): Promise<string[]> {
  if (!fs.existsSync(backupDir)) {
    return [];
  }

  const files = fs.readdirSync(backupDir);
  const backupFiles = files
    .filter(file => file.startsWith('unimolt-sati-') && file.endsWith('.json'))
    .map(file => path.join(backupDir, file))
    .sort()
    .reverse(); // Newest first

  return backupFiles;
}

/**
 * Display backups in a formatted list
 */
export async function displayBackups(backupDir: string = DEFAULT_BACKUP_DIR): Promise<void> {
  const backups = await listBackups(backupDir);

  if (backups.length === 0) {
    console.log('No backups found');
    return;
  }

  console.log(`\n📦 Found ${backups.length} backup(s):\n`);

  for (const backupPath of backups) {
    try {
      const data: KeypairData = JSON.parse(fs.readFileSync(backupPath, 'utf-8'));
      const fileName = path.basename(backupPath);
      const stats = fs.statSync(backupPath);

      console.log(`  ${fileName}`);
      console.log(`    Public Key: ${data.publicKey}`);
      console.log(`    Created: ${data.createdAt || 'unknown'}`);
      console.log(`    Network: ${data.network || 'unknown'}`);
      console.log(`    File Size: ${stats.size} bytes`);
      console.log(`    Backup Date: ${stats.mtime.toISOString()}`);
      console.log();
    } catch (error) {
      console.error(`  ⚠️  Failed to read ${path.basename(backupPath)}: ${error}`);
    }
  }
}

/**
 * Restore a keypair from backup
 */
export async function restoreBackup(
  backupFile: string,
  credentialsPath: string = DEFAULT_CREDENTIALS_PATH
): Promise<void> {
  // Check if backup file exists
  if (!fs.existsSync(backupFile)) {
    throw new Error(`Backup file not found: ${backupFile}`);
  }

  // Read and validate backup data
  let backupData: KeypairData;
  try {
    backupData = JSON.parse(fs.readFileSync(backupFile, 'utf-8'));
  } catch (error) {
    throw new Error(`Invalid backup file format: ${error}`);
  }

  // Validate required fields
  if (!backupData.publicKey || !backupData.secretKey || !Array.isArray(backupData.secretKey)) {
    throw new Error('Invalid keypair data in backup file');
  }

  // Backup current keypair if it exists and is valid
  if (fs.existsSync(credentialsPath)) {
    try {
      console.log('⚠️  Current keypair exists. Creating backup before restore...');
      await backupExistingKeypair({ credentialsPath });
    } catch (error) {
      // If current keypair is corrupted, skip backup and proceed with restore
      console.log('⚠️  Current keypair appears corrupted. Skipping backup and proceeding with restore...');
    }
  }

  // Ensure credentials directory exists
  const credentialsDir = path.dirname(credentialsPath);
  if (!fs.existsSync(credentialsDir)) {
    fs.mkdirSync(credentialsDir, { recursive: true, mode: 0o700 });
  }

  // Restore backup
  fs.writeFileSync(credentialsPath, JSON.stringify(backupData, null, 2), { mode: 0o600 });

  console.log(`\n✅ Keypair restored from backup`);
  console.log(`   Backup: ${backupFile}`);
  console.log(`   Restored to: ${credentialsPath}`);
  console.log(`   Public Key: ${backupData.publicKey}`);
  console.log(`   Network: ${backupData.network || 'unknown'}`);
}

/**
 * Check if a keypair exists
 */
export function keypairExists(credentialsPath: string = DEFAULT_CREDENTIALS_PATH): boolean {
  return fs.existsSync(credentialsPath);
}

/**
 * Get keypair info without exposing secret key
 */
export async function getKeypairInfo(
  credentialsPath: string = DEFAULT_CREDENTIALS_PATH
): Promise<Omit<KeypairData, 'secretKey'> | null> {
  if (!fs.existsSync(credentialsPath)) {
    return null;
  }

  try {
    const data: KeypairData = JSON.parse(fs.readFileSync(credentialsPath, 'utf-8'));
    const { secretKey, ...info } = data;
    return info;
  } catch (error) {
    console.error(`Failed to read keypair: ${error}`);
    return null;
  }
}
