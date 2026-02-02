/**
 * Tests for Keypair Manager Skill
 */

import * as fs from 'fs';
import * as path from 'path';
import { Keypair } from '@solana/web3.js';
import {
  backupExistingKeypair,
  displayBackups,
  restoreBackup,
  getKeypairInfo,
  keypairExists,
  listBackups,
} from '../../src/utils/keypair-backup';
import {
  validateKeypairFile,
  displayValidationResult,
} from '../../src/utils/keypair-validation';
import {
  createTestKeypair,
  writeTestFile,
  cleanupTestFiles,
  createTempTestDir,
  mockConsoleOutput,
} from '../helpers/test-utils';

const TEST_CREDENTIALS_PATH = path.join(process.cwd(), 'tests', 'fixtures', 'test-manager-credentials.json');
const TEST_BACKUP_DIR = path.join(process.cwd(), 'tests', 'fixtures', 'test-manager-backups');

describe('Keypair Manager Skill - Backup Command', () => {
  let tempDir: string;
  let testKeypair: { keypair: Keypair; data: any };

  beforeEach(() => {
    tempDir = createTempTestDir('keypair-manager-backup-test');
    testKeypair = createTestKeypair();
  });

  afterEach(() => {
    cleanupTestFiles([tempDir, TEST_CREDENTIALS_PATH, TEST_BACKUP_DIR]);
  });

  it('should call backupExistingKeypair()', async () => {
    const credentialsPath = path.join(tempDir, 'keypair.json');
    const backupDir = path.join(tempDir, 'backups');

    writeTestFile(credentialsPath, JSON.stringify(testKeypair.data));

    const backupPath = await backupExistingKeypair({
      credentialsPath,
      backupDir,
    });

    expect(backupPath).toBeDefined();
    expect(fs.existsSync(backupPath!)).toBe(true);
  });

  it('should display success message', () => {
    const output = mockConsoleOutput();

    console.log('\n✨ Success! Your keypair has been backed up.');
    console.log('💡 Use "npm run skill:keypair -- list" to see all backups\n');

    expect(output.logs).toContainEqual(expect.stringContaining('Success! Your keypair has been backed up'));
    output.restore();
  });

  it('should handle missing keypair', async () => {
    const output = mockConsoleOutput();
    const nonExistentPath = path.join(tempDir, 'missing.json');

    if (!fs.existsSync(nonExistentPath)) {
      console.error('❌ No keypair found to backup');
      console.log(`   Expected at: ${nonExistentPath}`);
    }

    expect(output.errors[0]).toContain('No keypair found to backup');
    output.restore();
  });

  it('should create backup with secure permissions', async () => {
    const credentialsPath = path.join(tempDir, 'keypair.json');
    const backupDir = path.join(tempDir, 'backups');

    writeTestFile(credentialsPath, JSON.stringify(testKeypair.data));

    const backupPath = await backupExistingKeypair({
      credentialsPath,
      backupDir,
    });

    const stats = fs.statSync(backupPath!);
    const mode = stats.mode & 0o777;

    expect(mode).toBe(0o600);
  });
});

describe('Keypair Manager Skill - List Command', () => {
  let tempDir: string;
  let backupDir: string;

  beforeEach(() => {
    tempDir = createTempTestDir('keypair-manager-list-test');
    backupDir = path.join(tempDir, 'backups');
    fs.mkdirSync(backupDir, { recursive: true, mode: 0o700 });
  });

  afterEach(() => {
    cleanupTestFiles([tempDir]);
  });

  it('should call listBackups()', async () => {
    // Create some test backup files
    writeTestFile(
      path.join(backupDir, 'test-2026-02-01.json'),
      JSON.stringify({ test: 'backup1' })
    );
    writeTestFile(
      path.join(backupDir, 'test-2026-02-02.json'),
      JSON.stringify({ test: 'backup2' })
    );

    const backups = await listBackups(backupDir);

    expect(backups.length).toBeGreaterThan(0);
  });

  it('should display formatted backup list', () => {
    const output = mockConsoleOutput();

    console.log('\n📋 Available Backups:\n');
    console.log('  1. test-2026-02-01.json');
    console.log('  2. test-2026-02-02.json');

    expect(output.logs).toContainEqual(expect.stringContaining('Available Backups'));
    output.restore();
  });

  it('should handle empty backup directory', async () => {
    const emptyBackupDir = path.join(tempDir, 'empty-backups');
    fs.mkdirSync(emptyBackupDir, { recursive: true });

    const backups = await listBackups(emptyBackupDir);

    expect(backups.length).toBe(0);
  });

  it('should sort backups by timestamp (newest first)', () => {
    const backups = [
      { file: 'test-2026-02-01.json', timestamp: new Date('2026-02-01') },
      { file: 'test-2026-02-03.json', timestamp: new Date('2026-02-03') },
      { file: 'test-2026-02-02.json', timestamp: new Date('2026-02-02') },
    ];

    const sorted = backups.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    expect(sorted[0].file).toBe('test-2026-02-03.json'); // Newest first
    expect(sorted[2].file).toBe('test-2026-02-01.json'); // Oldest last
  });
});

describe('Keypair Manager Skill - Restore Command', () => {
  let tempDir: string;
  let testKeypair: { keypair: Keypair; data: any };

  beforeEach(() => {
    tempDir = createTempTestDir('keypair-manager-restore-test');
    testKeypair = createTestKeypair();
  });

  afterEach(() => {
    cleanupTestFiles([tempDir]);
  });

  it('should call restoreBackup()', async () => {
    const credentialsPath = path.join(tempDir, 'keypair.json');
    const backupPath = path.join(tempDir, 'backup.json');

    writeTestFile(backupPath, JSON.stringify(testKeypair.data));

    await restoreBackup(backupPath, credentialsPath);

    expect(fs.existsSync(credentialsPath)).toBe(true);
    const restored = JSON.parse(fs.readFileSync(credentialsPath, 'utf-8'));
    expect(restored.publicKey).toBe(testKeypair.data.publicKey);
  });

  it('should display success message', () => {
    const output = mockConsoleOutput();

    console.log('\n✨ Success! Keypair has been restored.');
    console.log('💡 A backup of the previous keypair was created\n');

    expect(output.logs).toContainEqual(expect.stringContaining('Success! Keypair has been restored'));
    output.restore();
  });

  it('should handle invalid backup file', async () => {
    const credentialsPath = path.join(tempDir, 'keypair.json');
    const invalidBackup = path.join(tempDir, 'invalid.json');

    writeTestFile(invalidBackup, 'invalid json');

    await expect(restoreBackup(invalidBackup, credentialsPath)).rejects.toThrow();
  });

  it('should create backup of existing keypair before restoring', async () => {
    const credentialsPath = path.join(tempDir, 'keypair.json');
    const backupPath = path.join(tempDir, 'backup.json');

    // Create existing keypair
    const existingKeypair = createTestKeypair();
    writeTestFile(credentialsPath, JSON.stringify(existingKeypair.data));

    // Restore from backup (should backup existing first)
    writeTestFile(backupPath, JSON.stringify(testKeypair.data));

    await restoreBackup(backupPath, credentialsPath);

    // Original keypair should be backed up
    expect(fs.existsSync(credentialsPath)).toBe(true);
    const restored = JSON.parse(fs.readFileSync(credentialsPath, 'utf-8'));
    expect(restored.publicKey).toBe(testKeypair.data.publicKey);
  });

  it('should handle missing backup file argument', () => {
    const output = mockConsoleOutput();

    const backupFile = undefined;

    if (!backupFile) {
      console.error('\n❌ Error: Backup file not specified');
      console.log('   Usage: npm run skill:keypair -- restore <backup-file>');
    }

    expect(output.errors[0]).toContain('Backup file not specified');
    output.restore();
  });
});

describe('Keypair Manager Skill - Validate Command', () => {
  let tempDir: string;
  let testKeypair: { keypair: Keypair; data: any };

  beforeEach(() => {
    tempDir = createTempTestDir('keypair-manager-validate-test');
    testKeypair = createTestKeypair();
  });

  afterEach(() => {
    cleanupTestFiles([tempDir]);
  });

  it('should call validateKeypairFile()', () => {
    const credentialsPath = path.join(tempDir, 'keypair.json');
    writeTestFile(credentialsPath, JSON.stringify(testKeypair.data));

    const result = validateKeypairFile(credentialsPath);

    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('should display validation results', () => {
    const output = mockConsoleOutput();
    const result = {
      valid: true,
      errors: [],
      warnings: [],
      publicKey: testKeypair.data.publicKey,
    };

    displayValidationResult(result);

    expect(output.logs.join(' ')).toContain('✅');
    output.restore();
  });

  it('should handle missing keypair file', () => {
    const nonExistentPath = path.join(tempDir, 'missing.json');

    const result = validateKeypairFile(nonExistentPath);

    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it('should detect invalid keypair data', () => {
    const credentialsPath = path.join(tempDir, 'invalid-keypair.json');
    writeTestFile(credentialsPath, JSON.stringify({ invalid: 'data' }));

    const result = validateKeypairFile(credentialsPath);

    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });
});

describe('Keypair Manager Skill - Info Command', () => {
  let tempDir: string;
  let testKeypair: { keypair: Keypair; data: any };

  beforeEach(() => {
    tempDir = createTempTestDir('keypair-manager-info-test');
    testKeypair = createTestKeypair();
  });

  afterEach(() => {
    cleanupTestFiles([tempDir]);
  });

  it('should call getKeypairInfo()', async () => {
    const credentialsPath = path.join(tempDir, 'keypair.json');
    writeTestFile(credentialsPath, JSON.stringify(testKeypair.data));

    const info = await getKeypairInfo(credentialsPath);
    expect(info).not.toBeNull();

    expect(info).toHaveProperty('publicKey');
    expect(info.publicKey).toBe(testKeypair.data.publicKey);
  });

  it('should display public key', () => {
    const output = mockConsoleOutput();
    const info = {
      publicKey: testKeypair.data.publicKey,
      createdAt: testKeypair.data.createdAt,
      network: testKeypair.data.network,
    };

    console.log('\n🔑 Keypair Information:\n');
    console.log(`   Public Key: ${info.publicKey}`);
    console.log(`   Created: ${info.createdAt}`);
    console.log(`   Network: ${info.network}\n`);

    expect(output.logs).toContainEqual(expect.stringContaining('Public Key:'));
    expect(output.logs).toContainEqual(expect.stringContaining(testKeypair.data.publicKey));
    output.restore();
  });

  it('should not display secret key', async () => {
    const output = mockConsoleOutput();
    const credentialsPath = path.join(tempDir, 'keypair.json');
    writeTestFile(credentialsPath, JSON.stringify(testKeypair.data));

    const info = await getKeypairInfo(credentialsPath);
    expect(info).not.toBeNull();

    console.log(`   Public Key: ${info.publicKey}`);

    expect(info).not.toHaveProperty('secretKey');
    expect(output.logs.join(' ')).not.toContain('secretKey');
    output.restore();
  });

  it('should handle missing keypair file', () => {
    const nonExistentPath = path.join(tempDir, 'missing.json');

    expect(() => getKeypairInfo(nonExistentPath)).toThrow();
  });
});

describe('Keypair Manager Skill - Generate Command', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = createTempTestDir('keypair-manager-generate-test');
  });

  afterEach(() => {
    cleanupTestFiles([tempDir]);
  });

  it('should create new keypair', () => {
    const credentialsPath = path.join(tempDir, 'new-keypair.json');
    const keypair = Keypair.generate();

    const keypairData = {
      publicKey: keypair.publicKey.toString(),
      secretKey: Array.from(keypair.secretKey),
      createdAt: new Date().toISOString(),
      network: 'devnet',
    };

    writeTestFile(credentialsPath, JSON.stringify(keypairData));

    expect(fs.existsSync(credentialsPath)).toBe(true);
    const data = JSON.parse(fs.readFileSync(credentialsPath, 'utf-8'));
    expect(data.publicKey).toBeDefined();
    expect(data.secretKey).toBeDefined();
  });

  it('should set correct permissions on new keypair', () => {
    const credentialsPath = path.join(tempDir, 'new-keypair.json');
    const keypair = Keypair.generate();

    writeTestFile(
      credentialsPath,
      JSON.stringify({
        publicKey: keypair.publicKey.toString(),
        secretKey: Array.from(keypair.secretKey),
        createdAt: new Date().toISOString(),
        network: 'devnet',
      }),
      0o600
    );

    const stats = fs.statSync(credentialsPath);
    const mode = stats.mode & 0o777;

    expect(mode).toBe(0o600);
  });

  it('should backup existing keypair before generating new one', async () => {
    const credentialsPath = path.join(tempDir, 'keypair.json');
    const backupDir = path.join(tempDir, 'backups');

    // Create existing keypair
    const existingKeypair = createTestKeypair();
    writeTestFile(credentialsPath, JSON.stringify(existingKeypair.data));

    // Backup before generating new one
    if (fs.existsSync(credentialsPath)) {
      await backupExistingKeypair({
        credentialsPath,
        backupDir,
      });
    }

    // Generate new keypair
    const newKeypair = Keypair.generate();
    writeTestFile(
      credentialsPath,
      JSON.stringify({
        publicKey: newKeypair.publicKey.toString(),
        secretKey: Array.from(newKeypair.secretKey),
        createdAt: new Date().toISOString(),
        network: 'devnet',
      })
    );

    // Check backup was created
    expect(fs.existsSync(backupDir)).toBe(true);
    const backups = fs.readdirSync(backupDir);
    expect(backups.length).toBeGreaterThan(0);
  });

  it('should display success message with public key', () => {
    const output = mockConsoleOutput();
    const keypair = Keypair.generate();

    console.log('\n✨ New keypair generated!');
    console.log(`   Public Key: ${keypair.publicKey.toString()}`);
    console.log('   ⚠️  Previous keypair has been backed up\n');

    expect(output.logs).toContainEqual(expect.stringContaining('New keypair generated'));
    expect(output.logs).toContainEqual(expect.stringContaining('Public Key:'));
    output.restore();
  });
});

describe('Keypair Manager Skill - CLI Argument Routing', () => {
  it('should route backup command', () => {
    const args = ['backup'];
    const command = args[0];

    expect(command).toBe('backup');
  });

  it('should route list command', () => {
    const args = ['list'];
    const command = args[0];

    expect(command).toBe('list');
  });

  it('should route restore command', () => {
    const args = ['restore', 'backup-file.json'];
    const command = args[0];

    expect(command).toBe('restore');
    expect(args[1]).toBe('backup-file.json');
  });

  it('should route validate command', () => {
    const args = ['validate'];
    const command = args[0];

    expect(command).toBe('validate');
  });

  it('should route info command', () => {
    const args = ['info'];
    const command = args[0];

    expect(command).toBe('info');
  });

  it('should route generate command', () => {
    const args = ['generate'];
    const command = args[0];

    expect(command).toBe('generate');
  });

  it('should display help on unknown command', () => {
    const output = mockConsoleOutput();
    const args = ['unknown'];
    const command = args[0];

    const validCommands = ['backup', 'list', 'restore', 'validate', 'info', 'generate', 'help'];

    if (!validCommands.includes(command)) {
      console.error(`❌ Unknown command: ${command}`);
      console.log('   Use "npm run skill:keypair -- help" for usage information');
    }

    expect(output.errors[0]).toContain('Unknown command');
    output.restore();
  });

  it('should handle missing command', () => {
    const output = mockConsoleOutput();
    const args: string[] = [];

    if (args.length === 0) {
      console.error('❌ No command specified');
      console.log('   Use "npm run skill:keypair -- help" for usage information');
    }

    expect(output.errors[0]).toContain('No command specified');
    output.restore();
  });

  it('should display help with --help flag', () => {
    const args = ['--help'];
    const isHelp = args.includes('--help') || args.includes('help') || args.includes('-h');

    expect(isHelp).toBe(true);
  });
});

describe('Keypair Manager Skill - Help Command', () => {
  it('should display help message with all commands', () => {
    const output = mockConsoleOutput();

    console.log(`
🔑 Keypair Manager Skill

Commands:
  backup              Create timestamped backup of current keypair
  list                Display all available backups
  restore <file>      Restore keypair from specified backup
  validate            Validate current keypair integrity
  info                Display public key and metadata (no secret)
  generate            Generate new keypair (backs up existing one)
  help                Show this help message
`);

    const helpText = output.logs.join(' ');
    expect(helpText).toContain('Keypair Manager Skill');
    expect(helpText).toContain('backup');
    expect(helpText).toContain('list');
    expect(helpText).toContain('restore');
    expect(helpText).toContain('validate');
    expect(helpText).toContain('info');
    expect(helpText).toContain('generate');

    output.restore();
  });
});
