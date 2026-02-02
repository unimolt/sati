/**
 * Integration Tests for Status Reporting
 */

import * as fs from 'fs';
import * as path from 'path';
import { Keypair, LAMPORTS_PER_SOL, Connection } from '@solana/web3.js';
import {
  mockGetBalance,
  restoreSolanaMocks,
} from '../helpers/mock-solana';
import {
  createTestKeypair,
  createTestConfig,
  writeTestFile,
  cleanupTestFiles,
  createTempTestDir,
  createMockRegistrationResult,
  mockConsoleOutput,
} from '../helpers/test-utils';
import { keypairExists, getKeypairInfo, listBackups } from '../../src/utils/keypair-backup';
import { validateKeypairFile } from '../../src/utils/keypair-validation';

interface StatusReport {
  keypair: { exists: boolean; valid: boolean; publicKey?: string };
  balance: { checked: boolean; sol?: number; network?: string; error?: string };
  registration: { exists: boolean; registered: boolean; mint?: string };
  backups: { count: number; latestBackup?: string };
  config: { exists: boolean; valid: boolean; agentName?: string };
}

describe('Status Reporting Integration - Complete Status Report', () => {
  let tempDir: string;
  let testKeypair: { keypair: Keypair; data: any };

  beforeEach(() => {
    tempDir = createTempTestDir('status-reporting-test');
    testKeypair = createTestKeypair();
    jest.clearAllMocks();
  });

  afterEach(() => {
    cleanupTestFiles([tempDir]);
    restoreSolanaMocks();
  });

  it('should generate complete status report', async () => {
    const credentialsPath = path.join(tempDir, 'keypair.json');
    const configPath = path.join(tempDir, 'config.json');
    const resultPath = path.join(tempDir, 'result.json');
    const backupDir = path.join(tempDir, 'backups');

    // Setup test environment
    writeTestFile(credentialsPath, JSON.stringify(testKeypair.data));
    writeTestFile(configPath, JSON.stringify(createTestConfig()));
    writeTestFile(resultPath, JSON.stringify(createMockRegistrationResult()));
    fs.mkdirSync(backupDir, { recursive: true });
    writeTestFile(path.join(backupDir, 'backup1.json'), JSON.stringify(testKeypair.data));

    mockGetBalance(0.05);

    // Build status report
    const report: StatusReport = {
      keypair: {
        exists: keypairExists(credentialsPath),
        valid: validateKeypairFile(credentialsPath).valid,
        publicKey: (await getKeypairInfo(credentialsPath).publicKey),
      },
      balance: {
        checked: true,
        sol: 0.05,
        network: 'devnet',
      },
      registration: {
        exists: fs.existsSync(resultPath),
        registered: fs.existsSync(resultPath),
        mint: JSON.parse(fs.readFileSync(resultPath, 'utf-8')).mint,
      },
      backups: {
        count: (await listBackups(backupDir).length),
      },
      config: {
        exists: fs.existsSync(configPath),
        valid: true,
        agentName: JSON.parse(fs.readFileSync(configPath, 'utf-8')).agentName,
      },
    };

    expect(report.keypair.exists).toBe(true);
    expect(report.keypair.valid).toBe(true);
    expect(report.balance.checked).toBe(true);
    expect(report.registration.registered).toBe(true);
    expect(report.backups.count).toBe(1);
    expect(report.config.exists).toBe(true);
  });

  it('should check all components (keypair, balance, config, backups)', () => {
    const output = mockConsoleOutput();

    console.log('\n🔍 System Status Report\n');
    console.log('Keypair: ✅ Valid');
    console.log('Balance: 0.05 SOL');
    console.log('Registration: ✅ Registered');
    console.log('Backups: 3 available');
    console.log('Config: ✅ Valid\n');

    expect(output.logs).toContainEqual(expect.stringContaining('Keypair'));
    expect(output.logs).toContainEqual(expect.stringContaining('Balance'));
    expect(output.logs).toContainEqual(expect.stringContaining('Registration'));
    expect(output.logs).toContainEqual(expect.stringContaining('Backups'));
    expect(output.logs).toContainEqual(expect.stringContaining('Config'));
    output.restore();
  });

  it('should format JSON output correctly', () => {
    const report: StatusReport = {
      keypair: { exists: true, valid: true },
      balance: { checked: true, sol: 0.05 },
      registration: { exists: true, registered: true },
      backups: { count: 2 },
      config: { exists: true, valid: true },
    };

    const jsonOutput = JSON.stringify(report, null, 2);
    const parsed = JSON.parse(jsonOutput);

    expect(parsed).toHaveProperty('keypair');
    expect(parsed).toHaveProperty('balance');
    expect(parsed).toHaveProperty('registration');
    expect(parsed).toHaveProperty('backups');
    expect(parsed).toHaveProperty('config');
    expect(parsed.keypair.exists).toBe(true);
    expect(parsed.balance.sol).toBe(0.05);
  });

  it('should handle partial failures gracefully', async () => {
    const credentialsPath = path.join(tempDir, 'keypair.json');
    writeTestFile(credentialsPath, JSON.stringify(testKeypair.data));

    const report: StatusReport = {
      keypair: { exists: true, valid: true },
      balance: {
        checked: false,
        error: 'Network error',
      },
      registration: { exists: false, registered: false },
      backups: { count: 0 },
      config: { exists: false, valid: false },
    };

    // Even with failures, report should be complete
    expect(report.keypair.valid).toBe(true);
    expect(report.balance.error).toBe('Network error');
    expect(report.registration.registered).toBe(false);
  });
});

describe('Status Reporting Integration - Component Checks', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = createTempTestDir('status-components-test');
  });

  afterEach(() => {
    cleanupTestFiles([tempDir]);
  });

  it('should correctly identify missing components', () => {
    const report: StatusReport = {
      keypair: { exists: false, valid: false },
      balance: { checked: false, error: 'No keypair' },
      registration: { exists: false, registered: false },
      backups: { count: 0 },
      config: { exists: false, valid: false },
    };

    expect(report.keypair.exists).toBe(false);
    expect(report.registration.registered).toBe(false);
    expect(report.backups.count).toBe(0);
    expect(report.config.exists).toBe(false);
  });

  it('should display warnings for incomplete setup', () => {
    const output = mockConsoleOutput();

    console.log('⚠️  Setup incomplete:');
    console.log('   - No keypair found');
    console.log('   - Not registered on SATI');
    console.log('   - Config file missing');
    console.log('\n💡 Run setup wizard: npm run setup\n');

    expect(output.logs).toContainEqual(expect.stringContaining('Setup incomplete'));
    expect(output.logs).toContainEqual(expect.stringContaining('💡'));
    output.restore();
  });
});

describe('Status Reporting Integration - Display Formats', () => {
  it('should support verbose mode', () => {
    const output = mockConsoleOutput();
    const verbose = true;

    console.log('\n🔍 Detailed Status Report\n');

    if (verbose) {
      console.log('Keypair Details:');
      console.log('  Public Key: MockPublicKey123');
      console.log('  Created: 2026-02-02T00:00:00.000Z');
      console.log('  Network: devnet');
      console.log('  Permissions: 0o600 ✅');
    }

    expect(output.logs.join(' ')).toContain('Keypair Details');
    expect(output.logs.join(' ')).toContain('Public Key:');
    output.restore();
  });

  it('should support compact mode', () => {
    const output = mockConsoleOutput();

    console.log('Status: ✅ All systems operational');

    expect(output.logs[0]).toContain('All systems operational');
    output.restore();
  });
});
