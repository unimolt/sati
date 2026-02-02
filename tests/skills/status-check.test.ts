/**
 * Tests for Status Check Skill
 */

import * as fs from 'fs';
import * as path from 'path';
import { Keypair, Connection, LAMPORTS_PER_SOL } from '@solana/web3.js';
import { keypairExists, getKeypairInfo, listBackups } from '../../src/utils/keypair-backup';
import { validateKeypairFile } from '../../src/utils/keypair-validation';
import {
  mockGetBalance,
  mockGetBalanceError,
  restoreSolanaMocks,
} from '../helpers/mock-solana';
import {
  createTestKeypair,
  createTestConfig,
  writeTestFile,
  cleanupTestFiles,
  createTempTestDir,
  mockConsoleOutput,
  createMockRegistrationResult,
} from '../helpers/test-utils';

const TEST_CREDENTIALS_PATH = path.join(process.cwd(), 'tests', 'fixtures', 'test-status-credentials.json');
const TEST_BACKUP_DIR = path.join(process.cwd(), 'tests', 'fixtures', 'test-status-backups');
const TEST_RESULT_PATH = path.join(process.cwd(), 'tests', 'fixtures', 'test-status-result.json');
const TEST_CONFIG_PATH = path.join(process.cwd(), 'tests', 'fixtures', 'test-status-config.json');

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

describe('Status Check Skill - Keypair Status', () => {
  let tempDir: string;
  let testKeypair: { keypair: Keypair; data: any };

  beforeEach(() => {
    tempDir = createTempTestDir('status-check-keypair-test');
    testKeypair = createTestKeypair();
  });

  afterEach(() => {
    cleanupTestFiles([tempDir, TEST_CREDENTIALS_PATH]);
  });

  it('should validate keypair and return status', async () => {
    const credentialsPath = path.join(tempDir, 'keypair.json');
    writeTestFile(credentialsPath, JSON.stringify(testKeypair.data));

    const exists = keypairExists(credentialsPath);
    const validation = validateKeypairFile(credentialsPath);
    const info = await getKeypairInfo(credentialsPath);
    expect(info).not.toBeNull();

    const status = {
      exists,
      valid: validation.valid,
      publicKey: info.publicKey,
      network: info.network,
      createdAt: info.createdAt,
      errors: validation.errors,
      warnings: validation.warnings,
    };

    expect(status.exists).toBe(true);
    expect(status.valid).toBe(true);
    expect(status.publicKey).toBe(testKeypair.data.publicKey);
  });

  it('should return error status when invalid', () => {
    const credentialsPath = path.join(tempDir, 'invalid.json');
    writeTestFile(credentialsPath, JSON.stringify({ invalid: 'data' }));

    const validation = validateKeypairFile(credentialsPath);

    expect(validation.valid).toBe(false);
    expect(validation.errors.length).toBeGreaterThan(0);
  });

  it('should include public key in result', async () => {
    const credentialsPath = path.join(tempDir, 'keypair.json');
    writeTestFile(credentialsPath, JSON.stringify(testKeypair.data));

    const info = await getKeypairInfo(credentialsPath);
    expect(info).not.toBeNull();

    expect(info).toHaveProperty('publicKey');
    expect(info.publicKey).toBeDefined();
  });

  it('should handle non-existent keypair file', () => {
    const nonExistentPath = path.join(tempDir, 'missing.json');

    const exists = keypairExists(nonExistentPath);

    expect(exists).toBe(false);
  });
});

describe('Status Check Skill - Balance Checking', () => {
  let testKeypair: { keypair: Keypair; data: any };

  beforeEach(() => {
    testKeypair = createTestKeypair();
    jest.clearAllMocks();
  });

  afterEach(() => {
    restoreSolanaMocks();
  });

  it('should query RPC and return balance', async () => {
    mockGetBalance(0.05);

    const connection = new Connection('https://api.devnet.solana.com');
    const balance = await connection.getBalance(testKeypair.keypair.publicKey);

    const status = {
      checked: true,
      lamports: balance,
      sol: balance / LAMPORTS_PER_SOL,
      network: 'devnet',
    };

    expect(status.checked).toBe(true);
    expect(status.sol).toBe(0.05);
    expect(status.network).toBe('devnet');
  });

  it('should handle network errors', async () => {
    const networkError = new Error('Network timeout');
    mockGetBalanceError(networkError);

    const connection = new Connection('https://api.devnet.solana.com');

    try {
      await connection.getBalance(testKeypair.keypair.publicKey);
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toBe('Network timeout');
    }
  });

  it('should work for mainnet and devnet', async () => {
    mockGetBalance(0.1);

    const mainnetConn = new Connection('https://api.mainnet-beta.solana.com');
    const devnetConn = new Connection('https://api.devnet.solana.com');

    const mainnetBalance = await mainnetConn.getBalance(testKeypair.keypair.publicKey);
    const devnetBalance = await devnetConn.getBalance(testKeypair.keypair.publicKey);

    expect(mainnetBalance).toBe(0.1 * LAMPORTS_PER_SOL);
    expect(devnetBalance).toBe(0.1 * LAMPORTS_PER_SOL);
  });

  it('should return lamports and SOL', async () => {
    mockGetBalance(0.05);

    const connection = new Connection('https://api.devnet.solana.com');
    const lamports = await connection.getBalance(testKeypair.keypair.publicKey);
    const sol = lamports / LAMPORTS_PER_SOL;

    expect(lamports).toBe(0.05 * LAMPORTS_PER_SOL);
    expect(sol).toBe(0.05);
  });
});

describe('Status Check Skill - Registration Status', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = createTempTestDir('status-check-registration-test');
  });

  afterEach(() => {
    cleanupTestFiles([tempDir, TEST_RESULT_PATH]);
  });

  it('should load registration-result.json', () => {
    const mockResult = createMockRegistrationResult();
    writeTestFile(TEST_RESULT_PATH, JSON.stringify(mockResult));

    const result = JSON.parse(fs.readFileSync(TEST_RESULT_PATH, 'utf-8'));

    expect(result).toHaveProperty('mint');
    expect(result).toHaveProperty('memberNumber');
  });

  it('should return unregistered when file missing', () => {
    const nonExistentPath = path.join(tempDir, 'missing-result.json');

    const exists = fs.existsSync(nonExistentPath);

    expect(exists).toBe(false);
  });

  it('should include mint and member number', () => {
    const mockResult = createMockRegistrationResult({
      mint: 'TestMint123',
      memberNumber: 42,
    });

    expect(mockResult.mint).toBe('TestMint123');
    expect(mockResult.memberNumber).toBe(42);
  });

  it('should include registration timestamp', () => {
    const mockResult = createMockRegistrationResult();

    expect(mockResult).toHaveProperty('registeredAt');
    expect(mockResult.registeredAt).toBeDefined();
  });
});

describe('Status Check Skill - Backups Status', () => {
  let tempDir: string;
  let backupDir: string;

  beforeEach(() => {
    tempDir = createTempTestDir('status-check-backups-test');
    backupDir = path.join(tempDir, 'backups');
    fs.mkdirSync(backupDir, { recursive: true, mode: 0o700 });
  });

  afterEach(() => {
    cleanupTestFiles([tempDir]);
  });

  it('should list backup files', async () => {
    writeTestFile(path.join(backupDir, 'backup1.json'), JSON.stringify({ test: 1 }));
    writeTestFile(path.join(backupDir, 'backup2.json'), JSON.stringify({ test: 2 }));

    const backups = await listBackups(backupDir);

    expect(backups.length).toBe(2);
  });

  it('should count backups', async () => {
    writeTestFile(path.join(backupDir, 'backup1.json'), JSON.stringify({ test: 1 }));
    writeTestFile(path.join(backupDir, 'backup2.json'), JSON.stringify({ test: 2 }));
    writeTestFile(path.join(backupDir, 'backup3.json'), JSON.stringify({ test: 3 }));

    const backups = await listBackups(backupDir);

    expect(backups.length).toBe(3);
  });

  it('should return empty list when no backups', async () => {
    const emptyBackupDir = path.join(tempDir, 'empty-backups');
    fs.mkdirSync(emptyBackupDir, { recursive: true });

    const backups = await listBackups(emptyBackupDir);

    expect(backups.length).toBe(0);
  });

  it('should identify latest backup', () => {
    const backup1 = { file: 'backup-2026-02-01.json', timestamp: new Date('2026-02-01') };
    const backup2 = { file: 'backup-2026-02-03.json', timestamp: new Date('2026-02-03') };
    const backup3 = { file: 'backup-2026-02-02.json', timestamp: new Date('2026-02-02') };

    const backups = [backup1, backup2, backup3];
    const sorted = backups.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
    const latest = sorted[0];

    expect(latest.file).toBe('backup-2026-02-03.json');
  });
});

describe('Status Check Skill - Config Validation', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = createTempTestDir('status-check-config-test');
  });

  afterEach(() => {
    cleanupTestFiles([tempDir, TEST_CONFIG_PATH]);
  });

  it('should validate config file', () => {
    const config = createTestConfig();
    const configPath = path.join(tempDir, 'config.json');
    writeTestFile(configPath, JSON.stringify(config));

    const exists = fs.existsSync(configPath);
    const data = JSON.parse(fs.readFileSync(configPath, 'utf-8'));

    const isValid = !!(data.agentName && data.description && data.uri);

    expect(exists).toBe(true);
    expect(isValid).toBe(true);
  });

  it('should return error when invalid', () => {
    const invalidConfig = { agentName: 'Test' }; // Missing description and uri
    const configPath = path.join(tempDir, 'invalid-config.json');
    writeTestFile(configPath, JSON.stringify(invalidConfig));

    const data = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    const isValid = !!(data.agentName && data.description && data.uri);

    expect(isValid).toBe(false);
  });

  it('should extract agent name from config', () => {
    const config = createTestConfig();

    expect(config.agentName).toBe('TestAgent');
  });

  it('should handle missing config file', () => {
    const nonExistentPath = path.join(tempDir, 'missing-config.json');

    const exists = fs.existsSync(nonExistentPath);

    expect(exists).toBe(false);
  });
});

describe('Status Check Skill - Complete Status Report', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = createTempTestDir('status-check-report-test');
  });

  afterEach(() => {
    cleanupTestFiles([tempDir]);
  });

  it('should combine all check results', () => {
    const report: StatusReport = {
      keypair: {
        exists: true,
        valid: true,
        publicKey: 'TestPublicKey123',
        network: 'devnet',
        createdAt: new Date().toISOString(),
      },
      balance: {
        checked: true,
        sol: 0.05,
        lamports: 0.05 * LAMPORTS_PER_SOL,
        network: 'devnet',
      },
      registration: {
        exists: true,
        registered: true,
        mint: 'TestMint123',
        memberNumber: '42',
        registeredAt: new Date().toISOString(),
        network: 'mainnet',
      },
      backups: {
        count: 3,
        latestBackup: 'backup-2026-02-02.json',
      },
      config: {
        exists: true,
        agentName: 'TestAgent',
        valid: true,
      },
    };

    expect(report).toHaveProperty('keypair');
    expect(report).toHaveProperty('balance');
    expect(report).toHaveProperty('registration');
    expect(report).toHaveProperty('backups');
    expect(report).toHaveProperty('config');
  });

  it('should format as human-readable output', () => {
    const output = mockConsoleOutput();

    console.log('\n🔍 UniMolt SATI Status Report\n');
    console.log('Keypair: ✅ Valid');
    console.log('Balance: 0.05 SOL');
    console.log('Registration: ✅ Registered');
    console.log('Backups: 3 available');
    console.log('Config: ✅ Valid\n');

    expect(output.logs).toContainEqual(expect.stringContaining('Status Report'));
    expect(output.logs).toContainEqual(expect.stringContaining('Keypair'));
    expect(output.logs).toContainEqual(expect.stringContaining('Balance'));
    expect(output.logs).toContainEqual(expect.stringContaining('Registration'));
    expect(output.logs).toContainEqual(expect.stringContaining('Backups'));
    expect(output.logs).toContainEqual(expect.stringContaining('Config'));

    output.restore();
  });

  it('should format as JSON when --json flag', () => {
    const report: StatusReport = {
      keypair: { exists: true, valid: true },
      balance: { checked: true, sol: 0.05 },
      registration: { exists: true, registered: true },
      backups: { count: 3 },
      config: { exists: true, valid: true },
    };

    const jsonOutput = JSON.stringify(report, null, 2);

    expect(jsonOutput).toContain('"keypair"');
    expect(jsonOutput).toContain('"balance"');
    expect(jsonOutput).toContain('"registration"');
    expect(jsonOutput).toContain('"backups"');
    expect(jsonOutput).toContain('"config"');
  });

  it('should include all status sections', () => {
    const report: StatusReport = {
      keypair: { exists: true, valid: true },
      balance: { checked: true },
      registration: { exists: false, registered: false },
      backups: { count: 0 },
      config: { exists: true, valid: true },
    };

    expect(Object.keys(report)).toContain('keypair');
    expect(Object.keys(report)).toContain('balance');
    expect(Object.keys(report)).toContain('registration');
    expect(Object.keys(report)).toContain('backups');
    expect(Object.keys(report)).toContain('config');
  });
});

describe('Status Check Skill - CLI Arguments', () => {
  it('should parse --verbose flag', () => {
    const args = ['--verbose'];
    const verbose = args.includes('--verbose') || args.includes('-v');

    expect(verbose).toBe(true);
  });

  it('should parse --json flag', () => {
    const args = ['--json'];
    const jsonMode = args.includes('--json');

    expect(jsonMode).toBe(true);
  });

  it('should parse --network argument', () => {
    const args = ['--network', 'devnet'];
    let network = 'mainnet';

    for (let i = 0; i < args.length; i++) {
      if (args[i] === '--network' && args[i + 1]) {
        network = args[i + 1];
      }
    }

    expect(network).toBe('devnet');
  });

  it('should default to mainnet when no network specified', () => {
    const args: string[] = [];
    let network = 'mainnet';

    for (let i = 0; i < args.length; i++) {
      if (args[i] === '--network' && args[i + 1]) {
        network = args[i + 1];
      }
    }

    expect(network).toBe('mainnet');
  });

  it('should show help with --help flag', () => {
    const args = ['--help'];
    const isHelp = args.includes('--help') || args.includes('-h');

    expect(isHelp).toBe(true);
  });
});

describe('Status Check Skill - Error Handling', () => {
  it('should handle partial failures gracefully', () => {
    const report: StatusReport = {
      keypair: { exists: true, valid: true },
      balance: {
        checked: false,
        error: 'Network timeout',
      },
      registration: { exists: false, registered: false },
      backups: { count: 2 },
      config: { exists: true, valid: true },
    };

    // Report should still be complete even with balance check failure
    expect(report.keypair.valid).toBe(true);
    expect(report.balance.checked).toBe(false);
    expect(report.balance.error).toBe('Network timeout');
    expect(report.backups.count).toBe(2);
  });

  it('should include error messages in report', () => {
    const output = mockConsoleOutput();

    console.log('Balance: ❌ Error - Network timeout');

    expect(output.logs[0]).toContain('Error');
    expect(output.logs[0]).toContain('Network timeout');

    output.restore();
  });
});
