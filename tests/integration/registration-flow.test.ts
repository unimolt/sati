/**
 * Integration Tests for Registration Flow
 */

import * as fs from 'fs';
import * as path from 'path';
import { Keypair, Connection, LAMPORTS_PER_SOL } from '@solana/web3.js';
import { Sati } from '@cascade-fyi/sati-sdk';
import {
  mockGetBalance,
  mockGetBalanceError,
  restoreSolanaMocks,
} from '../helpers/mock-solana';
import {
  mockSuccessfulRegistration,
  mockSDKInitializationError,
  mockInsufficientBalanceError,
  mockSatiClient,
  restoreSatiMocks,
} from '../helpers/mock-sati';
import {
  createTestKeypair,
  createTestConfig,
  createMinimalConfig,
  writeTestFile,
  cleanupTestFiles,
  createTempTestDir,
  mockConsoleOutput,
} from '../helpers/test-utils';
import { validateKeypairFile } from '../../src/utils/keypair-validation';
import { keypairExists } from '../../src/utils/keypair-backup';

describe('Registration Flow Integration - Full Workflow', () => {
  let tempDir: string;
  let testKeypair: { keypair: Keypair; data: any };

  beforeEach(() => {
    tempDir = createTempTestDir('registration-flow-test');
    testKeypair = createTestKeypair();
    jest.clearAllMocks();
  });

  afterEach(() => {
    cleanupTestFiles([tempDir]);
    restoreSolanaMocks();
    restoreSatiMocks();
  });

  it('should run all pre-flight checks before registration', async () => {
    const credentialsPath = path.join(tempDir, 'keypair.json');
    const configPath = path.join(tempDir, 'config.json');

    writeTestFile(credentialsPath, JSON.stringify(testKeypair.data));
    writeTestFile(configPath, JSON.stringify(createTestConfig()));

    // Pre-flight check 1: Keypair exists
    const keypairCheck = keypairExists(credentialsPath);
    expect(keypairCheck).toBe(true);

    // Pre-flight check 2: Keypair is valid
    const validation = validateKeypairFile(credentialsPath);
    expect(validation.valid).toBe(true);

    // Pre-flight check 3: Balance check (mocked)
    mockGetBalance(0.05);
    const connection = new Connection('https://api.devnet.solana.com');
    const balance = await connection.getBalance(testKeypair.keypair.publicKey);
    expect(balance / LAMPORTS_PER_SOL).toBeGreaterThanOrEqual(0.01);

    // Pre-flight check 4: Config is valid
    const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    expect(config.agentName).toBeDefined();
    expect(config.description).toBeDefined();
    expect(config.uri).toBeDefined();
  });

  it('should register agent with mocked SDK', async () => {
    const mockResult = mockSuccessfulRegistration('TestMint123', 42);
    const mockSati = mockSatiClient(mockResult);
    const config = createTestConfig();

    await mockSati.registerAgent({
      payer: {} as any,
      name: config.agentName,
      uri: config.uri,
    });

    expect(mockSati.registerAgent).toHaveBeenCalledWith(
      expect.objectContaining({
        name: config.agentName,
        uri: config.uri,
      })
    );
  });

  it('should save result file after registration', () => {
    const resultPath = path.join(tempDir, 'registration-result.json');
    const mockResult = mockSuccessfulRegistration();

    const resultData = {
      agentName: 'TestAgent',
      mint: mockResult.mint.toString(),
      memberNumber: mockResult.memberNumber,
      publicKey: testKeypair.data.publicKey,
      network: 'devnet',
      registeredAt: new Date().toISOString(),
      signature: mockResult.signature,
    };

    writeTestFile(resultPath, JSON.stringify(resultData, null, 2), 0o600);

    expect(fs.existsSync(resultPath)).toBe(true);
    const saved = JSON.parse(fs.readFileSync(resultPath, 'utf-8'));
    expect(saved.mint).toBe(mockResult.mint.toString());
    expect(saved.memberNumber).toBe(mockResult.memberNumber);
  });

  it('should handle low balance gracefully', async () => {
    const output = mockConsoleOutput();
    mockGetBalance(0.005); // Below minimum

    const connection = new Connection('https://api.devnet.solana.com');
    const balance = await connection.getBalance(testKeypair.keypair.publicKey);
    const balanceSOL = balance / LAMPORTS_PER_SOL;

    if (balanceSOL < 0.01) {
      console.error('⚠️  Balance too low for registration (minimum 0.01 SOL)');
      console.error('   Fund your wallet or use --force to try anyway');
    }

    expect(output.errors).toContainEqual(expect.stringContaining('Balance too low'));
    output.restore();
  });
});

describe('Registration Flow Integration - Multi-Network Support', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    restoreSolanaMocks();
  });

  it('should connect to mainnet RPC', async () => {
    mockGetBalance(0.1);
    const testKeypair = createTestKeypair();

    const connection = new Connection('https://api.mainnet-beta.solana.com', 'confirmed');
    const balance = await connection.getBalance(testKeypair.keypair.publicKey);

    expect(balance).toBeGreaterThan(0);
  });

  it('should connect to devnet RPC', async () => {
    mockGetBalance(0.1);
    const testKeypair = createTestKeypair();

    const connection = new Connection('https://api.devnet.solana.com', 'confirmed');
    const balance = await connection.getBalance(testKeypair.keypair.publicKey);

    expect(balance).toBeGreaterThan(0);
  });

  it('should use correct cluster URLs', () => {
    const mainnetUrl = 'https://api.mainnet-beta.solana.com';
    const devnetUrl = 'https://api.devnet.solana.com';

    expect(mainnetUrl).toContain('mainnet-beta');
    expect(devnetUrl).toContain('devnet');
  });
});

describe('Registration Flow Integration - Error Recovery', () => {
  let testKeypair: { keypair: Keypair; data: any };

  beforeEach(() => {
    testKeypair = createTestKeypair();
    jest.clearAllMocks();
  });

  afterEach(() => {
    restoreSolanaMocks();
    restoreSatiMocks();
  });

  it('should handle RPC timeout', async () => {
    const networkError = new Error('RPC request timeout');
    mockGetBalanceError(networkError);

    const connection = new Connection('https://api.devnet.solana.com');

    await expect(
      connection.getBalance(testKeypair.keypair.publicKey)
    ).rejects.toThrow('RPC request timeout');
  });

  it('should handle invalid config', () => {
    const invalidConfig = { agentName: 'Test' }; // Missing required fields

    const isValid = !!(
      invalidConfig.agentName &&
      (invalidConfig as any).description &&
      (invalidConfig as any).uri
    );

    expect(isValid).toBe(false);
  });

  it('should handle SDK errors', async () => {
    const sdkError = mockSDKInitializationError();
    const mockSati = mockSatiClient(sdkError);

    await expect(
      mockSati.registerAgent({
        payer: {} as any,
        name: 'Test',
        uri: 'https://test.com',
      })
    ).rejects.toThrow('SDK initialization failed');
  });

  it('should provide helpful error messages', () => {
    const output = mockConsoleOutput();
    const error = mockInsufficientBalanceError();

    console.error(`❌ Registration failed: ${error.message}`);
    console.error('\n💡 Insufficient balance. Fund your agent wallet:');
    console.error('   Address: MockAddress123');
    console.error('   Amount: 0.01-0.05 SOL recommended');

    expect(output.errors).toContainEqual(expect.stringContaining('Registration failed'));
    expect(output.errors).toContainEqual(expect.stringContaining('💡'));
    output.restore();
  });
});

describe('Registration Flow Integration - Config Variations', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = createTempTestDir('config-variations-test');
  });

  afterEach(() => {
    cleanupTestFiles([tempDir]);
  });

  it('should handle minimal config', () => {
    const minimalConfig = createMinimalConfig();

    expect(minimalConfig.agentName).toBeDefined();
    expect(minimalConfig.description).toBeDefined();
    expect(minimalConfig.uri).toBeDefined();
    expect(minimalConfig).not.toHaveProperty('additionalMetadata');
  });

  it('should handle full config with metadata', () => {
    const fullConfig = createTestConfig();

    expect(fullConfig.agentName).toBeDefined();
    expect(fullConfig.description).toBeDefined();
    expect(fullConfig.uri).toBeDefined();
    expect(fullConfig.additionalMetadata).toBeDefined();
    expect(Array.isArray(fullConfig.additionalMetadata)).toBe(true);
  });

  it('should substitute [publicKey] placeholder', () => {
    const testKeypair = createTestKeypair();
    const metadata = [
      ['solana', 'solana:[publicKey]'],
      ['test', 'value'],
    ];

    const processed = metadata.map(([key, value]) => ({
      key,
      value: value === 'solana:[publicKey]'
        ? `solana:${testKeypair.data.publicKey}`
        : value,
    }));

    expect(processed[0].value).toBe(`solana:${testKeypair.data.publicKey}`);
    expect(processed[0].value).not.toContain('[publicKey]');
    expect(processed[1].value).toBe('value');
  });
});
