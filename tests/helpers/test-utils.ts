/**
 * General test utilities and fixtures
 */

import * as fs from 'fs';
import * as path from 'path';
import { Keypair } from '@solana/web3.js';

export interface TestKeypairData {
  publicKey: string;
  secretKey: number[];
  createdAt: string;
  network: string;
}

/**
 * Create a test keypair with JSON data
 */
export function createTestKeypair(): { keypair: Keypair; data: TestKeypairData } {
  const keypair = Keypair.generate();

  const data: TestKeypairData = {
    publicKey: keypair.publicKey.toString(),
    secretKey: Array.from(keypair.secretKey),
    createdAt: new Date().toISOString(),
    network: 'devnet',
  };

  return { keypair, data };
}

/**
 * Create a test config for registration
 */
export function createTestConfig(overrides: Partial<any> = {}) {
  return {
    agentName: 'TestAgent',
    description: 'Test agent for unit testing',
    uri: 'https://example.com/test-agent',
    additionalMetadata: [
      ['test', 'true'],
      ['environment', 'testing'],
    ],
    ...overrides,
  };
}

/**
 * Create minimal valid registration config
 */
export function createMinimalConfig() {
  return {
    agentName: 'MinimalAgent',
    description: 'Minimal test agent',
    uri: 'https://example.com/minimal',
  };
}

/**
 * Create invalid config (missing required fields)
 */
export function createInvalidConfig() {
  return {
    agentName: 'InvalidAgent',
    // Missing description and uri
  };
}

/**
 * Write test file with secure permissions
 */
export function writeTestFile(filePath: string, content: string, mode: number = 0o600) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }
  fs.writeFileSync(filePath, content, { mode });
}

/**
 * Clean up test files and directories
 */
export function cleanupTestFiles(paths: string[]) {
  for (const testPath of paths) {
    if (fs.existsSync(testPath)) {
      const stats = fs.statSync(testPath);
      if (stats.isDirectory()) {
        fs.rmSync(testPath, { recursive: true, force: true });
      } else {
        fs.unlinkSync(testPath);
      }
    }
  }
}

/**
 * Create a temporary test directory
 */
export function createTempTestDir(name: string): string {
  const tempDir = path.join(process.cwd(), 'tests', 'fixtures', name);
  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true, mode: 0o700 });
  }
  return tempDir;
}

/**
 * Mock console output for testing
 */
export function mockConsoleOutput() {
  const originalLog = console.log;
  const originalError = console.error;
  const logs: string[] = [];
  const errors: string[] = [];

  console.log = jest.fn((...args) => {
    logs.push(args.join(' '));
  });

  console.error = jest.fn((...args) => {
    errors.push(args.join(' '));
  });

  return {
    logs,
    errors,
    restore: () => {
      console.log = originalLog;
      console.error = originalError;
    },
  };
}

/**
 * Create mock registration result
 */
export function createMockRegistrationResult(overrides: Partial<any> = {}) {
  return {
    agentName: 'TestAgent',
    mint: 'MockMintAddress123456789',
    memberNumber: 42,
    publicKey: 'MockPublicKey987654321',
    network: 'devnet',
    registeredAt: new Date().toISOString(),
    signature: 'mock-signature-123',
    ...overrides,
  };
}

/**
 * Wait for async operations (test helper)
 */
export function wait(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
