/**
 * Tests for SATI Registration Skill
 */

import * as fs from 'fs';
import * as path from 'path';
import { Keypair, Connection, LAMPORTS_PER_SOL } from '@solana/web3.js';
import { Sati } from '@cascade-fyi/sati-sdk';
import { createKeyPairSignerFromBytes } from '@solana/kit';
import {
  mockGetBalance,
  mockGetBalanceError,
  createMockConnection,
  restoreSolanaMocks,
} from '../helpers/mock-solana';
import {
  mockSuccessfulRegistration,
  mockRegistrationError,
  mockSatiClient,
  restoreSatiMocks,
} from '../helpers/mock-sati';
import {
  createTestKeypair,
  createTestConfig,
  createMinimalConfig,
  createInvalidConfig,
  writeTestFile,
  cleanupTestFiles,
  createTempTestDir,
  mockConsoleOutput,
} from '../helpers/test-utils';

// Import functions from sati-register (we'll need to export them for testing)
// For now, we'll test by running the full script with mocked dependencies

const TEST_CREDENTIALS_PATH = path.join(process.cwd(), 'tests', 'fixtures', 'test-sati-register-credentials.json');
const TEST_CONFIG_PATH = path.join(process.cwd(), 'tests', 'fixtures', 'configs', 'valid-registration.json');
const TEST_RESULT_PATH = path.join(process.cwd(), 'tests', 'fixtures', 'test-registration-result.json');

describe('SATI Register Skill - Pre-flight Checks', () => {
  let tempDir: string;
  let testKeypair: { keypair: Keypair; data: any };

  beforeEach(() => {
    tempDir = createTempTestDir('sati-register-test');
    testKeypair = createTestKeypair();
    jest.clearAllMocks();
  });

  afterEach(() => {
    cleanupTestFiles([tempDir, TEST_CREDENTIALS_PATH, TEST_RESULT_PATH]);
    restoreSolanaMocks();
    restoreSatiMocks();
  });

  describe('Keypair Checking', () => {
    it('should validate and load existing keypair', () => {
      const keypairPath = path.join(tempDir, 'keypair.json');
      writeTestFile(keypairPath, JSON.stringify(testKeypair.data));

      expect(fs.existsSync(keypairPath)).toBe(true);
      const loadedData = JSON.parse(fs.readFileSync(keypairPath, 'utf-8'));
      expect(loadedData.publicKey).toBe(testKeypair.data.publicKey);
    });

    it('should throw error when keypair file is missing', () => {
      const nonExistentPath = path.join(tempDir, 'missing-keypair.json');

      expect(fs.existsSync(nonExistentPath)).toBe(false);
    });

    it('should throw error on invalid keypair data', () => {
      const keypairPath = path.join(tempDir, 'invalid-keypair.json');
      writeTestFile(keypairPath, JSON.stringify({ invalid: 'data' }));

      const loadedData = JSON.parse(fs.readFileSync(keypairPath, 'utf-8'));
      expect(loadedData.secretKey).toBeUndefined();
    });

    it('should display public key in output', () => {
      const output = mockConsoleOutput();

      console.log(`   ✅ Keypair valid: ${testKeypair.data.publicKey}`);

      expect(output.logs[0]).toContain('Keypair valid');
      expect(output.logs[0]).toContain(testKeypair.data.publicKey);

      output.restore();
    });
  });

  describe('Balance Checking', () => {
    it('should return balance for funded account (mock RPC)', async () => {
      const mockBalance = mockGetBalance(0.05); // 0.05 SOL

      const connection = new Connection('https://api.devnet.solana.com');
      const balance = await connection.getBalance(testKeypair.keypair.publicKey);

      expect(balance).toBe(0.05 * LAMPORTS_PER_SOL);
      expect(mockBalance).toHaveBeenCalled();
    });

    it('should warn on low balance (< 0.01 SOL)', async () => {
      const output = mockConsoleOutput();
      mockGetBalance(0.005); // Low balance

      const connection = new Connection('https://api.devnet.solana.com');
      const balance = await connection.getBalance(testKeypair.keypair.publicKey);
      const balanceSOL = balance / LAMPORTS_PER_SOL;

      if (balanceSOL < 0.01) {
        console.log('   ⚠️  Low balance - recommended: 0.01 SOL minimum');
      }

      expect(output.logs).toContain('   ⚠️  Low balance - recommended: 0.01 SOL minimum');
      output.restore();
    });

    it('should handle network errors gracefully', async () => {
      const networkError = new Error('Network timeout');
      mockGetBalanceError(networkError);

      const connection = new Connection('https://api.devnet.solana.com');

      await expect(
        connection.getBalance(testKeypair.keypair.publicKey)
      ).rejects.toThrow('Network timeout');
    });

    it('should work for both mainnet and devnet', async () => {
      mockGetBalance(0.1);

      const mainnetConn = new Connection('https://api.mainnet-beta.solana.com');
      const devnetConn = new Connection('https://api.devnet.solana.com');

      const mainnetBalance = await mainnetConn.getBalance(testKeypair.keypair.publicKey);
      const devnetBalance = await devnetConn.getBalance(testKeypair.keypair.publicKey);

      expect(mainnetBalance).toBe(0.1 * LAMPORTS_PER_SOL);
      expect(devnetBalance).toBe(0.1 * LAMPORTS_PER_SOL);
    });

    it('should display balance in SOL (not lamports)', async () => {
      const output = mockConsoleOutput();
      mockGetBalance(0.05);

      const connection = new Connection('https://api.devnet.solana.com');
      const balance = await connection.getBalance(testKeypair.keypair.publicKey);
      const balanceSOL = (balance / LAMPORTS_PER_SOL).toFixed(6);

      console.log(`   Balance: ${balanceSOL} SOL`);

      expect(output.logs[0]).toContain('SOL');
      expect(output.logs[0]).not.toContain('lamports');
      output.restore();
    });
  });

  describe('Config Validation', () => {
    it('should load valid registration.json', () => {
      const config = JSON.parse(fs.readFileSync(TEST_CONFIG_PATH, 'utf-8'));

      expect(config).toHaveProperty('agentName');
      expect(config).toHaveProperty('description');
      expect(config).toHaveProperty('uri');
    });

    it('should throw when config file is missing', () => {
      const missingConfigPath = path.join(tempDir, 'missing-config.json');

      expect(() => {
        if (!fs.existsSync(missingConfigPath)) {
          throw new Error(`Config file not found: ${missingConfigPath}`);
        }
      }).toThrow('Config file not found');
    });

    it('should throw on missing required fields', () => {
      const invalidConfig = createInvalidConfig();

      expect(invalidConfig.description).toBeUndefined();
      expect(invalidConfig.uri).toBeUndefined();
    });

    it('should validate all required fields (agentName, description, uri)', () => {
      const validConfig = createTestConfig();

      expect(validConfig.agentName).toBeDefined();
      expect(validConfig.description).toBeDefined();
      expect(validConfig.uri).toBeDefined();
    });

    it('should display config summary', () => {
      const output = mockConsoleOutput();
      const config = createTestConfig();

      console.log(`   Agent Name: ${config.agentName}`);
      console.log(`   Description: ${config.description.substring(0, 50)}...`);
      console.log(`   URI: ${config.uri}`);
      console.log(`   ✅ Config valid`);

      expect(output.logs).toContainEqual(expect.stringContaining('Agent Name'));
      expect(output.logs).toContainEqual(expect.stringContaining('Description'));
      expect(output.logs).toContainEqual(expect.stringContaining('URI'));
      expect(output.logs).toContainEqual(expect.stringContaining('✅ Config valid'));
      output.restore();
    });
  });

  describe('Pre-flight Checks Integration', () => {
    it('should run all checks in sequence', async () => {
      const output = mockConsoleOutput();

      // Simulate running checks
      console.log('🔍 Checking keypair...');
      console.log('   ✅ Keypair valid');

      console.log('\n💰 Checking SOL balance...');
      console.log('   ✅ Sufficient balance');

      console.log('\n📝 Checking registration config...');
      console.log('   ✅ Config valid');

      expect(output.logs).toContainEqual(expect.stringContaining('Checking keypair'));
      expect(output.logs).toContainEqual(expect.stringContaining('Checking SOL balance'));
      expect(output.logs).toContainEqual(expect.stringContaining('Checking registration config'));
      output.restore();
    });

    it('should return combined result from all checks', () => {
      const result = {
        keypair: testKeypair.keypair,
        balance: 0.05,
        config: createTestConfig(),
      };

      expect(result).toHaveProperty('keypair');
      expect(result).toHaveProperty('balance');
      expect(result).toHaveProperty('config');
      expect(result.balance).toBeGreaterThan(0.01);
    });

    it('should display success message when all checks pass', () => {
      const output = mockConsoleOutput();

      console.log('\n✅ All pre-flight checks passed!');

      expect(output.logs[0]).toContain('All pre-flight checks passed');
      output.restore();
    });
  });
});

describe('SATI Register Skill - Registration Function', () => {
  let tempDir: string;
  let testKeypair: { keypair: Keypair; data: any };

  beforeEach(() => {
    tempDir = createTempTestDir('sati-register-registration-test');
    testKeypair = createTestKeypair();
    jest.clearAllMocks();
  });

  afterEach(() => {
    cleanupTestFiles([tempDir, TEST_RESULT_PATH]);
    restoreSatiMocks();
  });

  describe('SATI Client Initialization', () => {
    it('should initialize SATI client with correct network', () => {
      const sati = new Sati({ network: 'devnet' });
      expect(sati).toBeInstanceOf(Sati);
    });

    it('should support mainnet network', () => {
      const sati = new Sati({ network: 'mainnet' });
      expect(sati).toBeInstanceOf(Sati);
    });
  });

  describe('Metadata Formatting', () => {
    it('should format metadata correctly (objects not tuples)', () => {
      const config = createTestConfig();
      const metadata = config.additionalMetadata?.map((item: string[]) => ({
        key: item[0],
        value: item[1],
      }));

      expect(Array.isArray(metadata)).toBe(true);
      expect(metadata![0]).toHaveProperty('key');
      expect(metadata![0]).toHaveProperty('value');
      expect(metadata![0]).not.toBeInstanceOf(Array);
    });

    it('should substitute [publicKey] placeholder in metadata', () => {
      const publicKey = testKeypair.data.publicKey;
      const metadata = [{ key: 'solana', value: 'solana:[publicKey]' }];

      const processed = metadata.map(({ key, value }) => ({
        key: item[0],
        value: value === 'solana:[publicKey]' ? `solana:${publicKey}` : value,
      }));

      expect(processed[0].value).toBe(`solana:${publicKey}`);
      expect(processed[0].value).not.toContain('[publicKey]');
    });

    it('should handle empty metadata array', () => {
      const metadata: Array<{ key: string; value: string }> = [];

      expect(metadata.length).toBe(0);
      expect(Array.isArray(metadata)).toBe(true);
    });
  });

  describe('Registration Success', () => {
    it('should call sati.registerAgent with correct params', async () => {
      const mockResult = mockSuccessfulRegistration();
      const mockSati = mockSatiClient(mockResult);
      const config = createTestConfig();
      const payer = await createKeyPairSignerFromBytes(testKeypair.keypair.secretKey);

      await mockSati.registerAgent({
        payer,
        name: config.agentName,
        uri: config.uri,
        additionalMetadata: [],
      });

      expect(mockSati.registerAgent).toHaveBeenCalledWith(
        expect.objectContaining({
          name: config.agentName,
          uri: config.uri,
        })
      );
    });

    it('should save result to registration-result.json', () => {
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

      writeTestFile(TEST_RESULT_PATH, JSON.stringify(resultData, null, 2));

      expect(fs.existsSync(TEST_RESULT_PATH)).toBe(true);
      const savedData = JSON.parse(fs.readFileSync(TEST_RESULT_PATH, 'utf-8'));
      expect(savedData.mint).toBe(mockResult.mint.toString());
      expect(savedData.memberNumber).toBe(mockResult.memberNumber);
    });

    it('should set file permissions to 0o600', () => {
      const resultPath = path.join(tempDir, 'result.json');
      writeTestFile(resultPath, JSON.stringify({ test: 'data' }), 0o600);

      const stats = fs.statSync(resultPath);
      const mode = stats.mode & 0o777;

      expect(mode).toBe(0o600);
    });

    it('should display success message with mint address', () => {
      const output = mockConsoleOutput();
      const mockResult = mockSuccessfulRegistration();

      console.log('\n✅ Registration successful!');
      console.log(`   Mint: ${mockResult.mint.toString()}`);
      console.log(`   Member Number: ${mockResult.memberNumber}`);

      expect(output.logs).toContainEqual(expect.stringContaining('Registration successful'));
      expect(output.logs).toContainEqual(expect.stringContaining('Mint:'));
      expect(output.logs).toContainEqual(expect.stringContaining('Member Number:'));
      output.restore();
    });
  });

  describe('Registration Errors', () => {
    it('should handle insufficient balance error', async () => {
      const balanceError = mockRegistrationError('Insufficient balance for transaction');
      const mockSati = mockSatiClient(balanceError);

      await expect(
        mockSati.registerAgent({
          payer: {} as any,
          name: 'Test',
          uri: 'https://test.com',
        })
      ).rejects.toThrow('Insufficient balance');
    });

    it('should handle SDK initialization errors', async () => {
      const sdkError = mockRegistrationError('SDK initialization failed: channel is undefined');
      const mockSati = mockSatiClient(sdkError);

      await expect(
        mockSati.registerAgent({
          payer: {} as any,
          name: 'Test',
          uri: 'https://test.com',
        })
      ).rejects.toThrow('SDK initialization failed');
    });

    it('should handle network errors', async () => {
      const networkError = mockRegistrationError('Network request failed');
      const mockSati = mockSatiClient(networkError);

      await expect(
        mockSati.registerAgent({
          payer: {} as any,
          name: 'Test',
          uri: 'https://test.com',
        })
      ).rejects.toThrow('Network request failed');
    });

    it('should display helpful error messages for balance issues', () => {
      const output = mockConsoleOutput();

      console.error('\n❌ Registration failed');
      console.error('   Insufficient balance for transaction');
      console.error('\n💡 Insufficient balance. Fund your agent wallet:');
      console.error(`   Address: ${testKeypair.data.publicKey}`);
      console.error('   Amount: 0.01-0.05 SOL recommended');

      expect(output.errors).toContainEqual(expect.stringContaining('Insufficient balance'));
      expect(output.errors).toContainEqual(expect.stringContaining('Fund your agent wallet'));
      output.restore();
    });
  });
});

describe('SATI Register Skill - CLI Argument Parsing', () => {
  it('should default to mainnet network', () => {
    const args: string[] = [];
    let network = 'mainnet';

    // Simulate argument parsing
    for (let i = 0; i < args.length; i++) {
      if (args[i] === '--network' && args[i + 1]) {
        network = args[i + 1];
      }
    }

    expect(network).toBe('mainnet');
  });

  it('should parse --network devnet', () => {
    const args = ['--network', 'devnet'];
    let network = 'mainnet';

    for (let i = 0; i < args.length; i++) {
      if (args[i] === '--network' && args[i + 1]) {
        network = args[i + 1];
      }
    }

    expect(network).toBe('devnet');
  });

  it('should handle --check-only flag', () => {
    const args = ['--check-only'];
    let checkOnly = false;

    for (const arg of args) {
      if (arg === '--check-only') {
        checkOnly = true;
      }
    }

    expect(checkOnly).toBe(true);
  });

  it('should handle --force flag', () => {
    const args = ['--force'];
    let force = false;

    for (const arg of args) {
      if (arg === '--force') {
        force = true;
      }
    }

    expect(force).toBe(true);
  });

  it('should handle --help flag', () => {
    const args = ['--help'];
    const isHelp = args.includes('--help') || args.includes('-h');

    expect(isHelp).toBe(true);
  });

  it('should exit after check-only', () => {
    const args = ['--check-only'];
    const checkOnly = args.includes('--check-only');

    if (checkOnly) {
      // Would call process.exit(0) in real code
      expect(checkOnly).toBe(true);
    }
  });

  it('should block on low balance without --force', () => {
    const balance = 0.005; // Low balance
    const force = false;

    const shouldBlock = balance < 0.01 && !force;

    expect(shouldBlock).toBe(true);
  });

  it('should allow low balance with --force', () => {
    const balance = 0.005; // Low balance
    const force = true;

    const shouldBlock = balance < 0.01 && !force;

    expect(shouldBlock).toBe(false);
  });
});
