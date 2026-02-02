import * as fs from 'fs';
import * as path from 'path';
import { Keypair } from '@solana/web3.js';
import {
  validateKeypairData,
  verifyKeypairMatch,
  validateKeypairFile,
  loadKeypair,
  validatePublicKey,
  isValidSecretKey,
} from '../../src/utils/keypair-validation';

describe('Keypair Validation Utilities', () => {
  const testDir = path.join(__dirname, '../fixtures/test-validation');
  const validKeypairPath = path.join(testDir, 'valid-keypair.json');

  // Generate test keypair
  const testKeypair = Keypair.generate();
  const validKeypairData = {
    publicKey: testKeypair.publicKey.toString(),
    secretKey: Array.from(testKeypair.secretKey),
    createdAt: '2026-02-01T00:00:00.000Z',
    network: 'mainnet',
  };

  beforeEach(() => {
    // Clean up and recreate test directory
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
    fs.mkdirSync(testDir, { recursive: true, mode: 0o700 });
  });

  afterEach(() => {
    // Clean up test directory
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
  });

  describe('validateKeypairData', () => {
    it('should validate correct keypair data', () => {
      const result = validateKeypairData(validKeypairData);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should fail for null data', () => {
      const result = validateKeypairData(null);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Keypair data is null or undefined');
    });

    it('should fail for missing publicKey', () => {
      const invalidData = { ...validKeypairData };
      delete (invalidData as any).publicKey;

      const result = validateKeypairData(invalidData);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('publicKey'))).toBe(true);
    });

    it('should fail for invalid publicKey type', () => {
      const invalidData = { ...validKeypairData, publicKey: 123 };

      const result = validateKeypairData(invalidData);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('publicKey'))).toBe(true);
    });

    it('should fail for missing secretKey', () => {
      const invalidData = { ...validKeypairData };
      delete (invalidData as any).secretKey;

      const result = validateKeypairData(invalidData);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('secretKey'))).toBe(true);
    });

    it('should fail for non-array secretKey', () => {
      const invalidData = { ...validKeypairData, secretKey: 'not-an-array' };

      const result = validateKeypairData(invalidData as any);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('secretKey'))).toBe(true);
    });

    it('should fail for incorrect secretKey length', () => {
      const invalidData = {
        ...validKeypairData,
        secretKey: [1, 2, 3], // Too short
      };

      const result = validateKeypairData(invalidData);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('length'))).toBe(true);
    });

    it('should warn for invalid createdAt type', () => {
      const dataWithInvalidCreatedAt = {
        ...validKeypairData,
        createdAt: 12345, // Should be string
      };

      const result = validateKeypairData(dataWithInvalidCreatedAt as any);

      expect(result.warnings.some(w => w.includes('createdAt'))).toBe(true);
    });

    it('should warn for unknown network', () => {
      const dataWithUnknownNetwork = {
        ...validKeypairData,
        network: 'unknown-network',
      };

      const result = validateKeypairData(dataWithUnknownNetwork);

      expect(result.warnings.some(w => w.includes('network'))).toBe(true);
    });

    it('should accept valid networks', () => {
      const networks = ['mainnet', 'devnet', 'testnet'];

      for (const network of networks) {
        const data = { ...validKeypairData, network };
        const result = validateKeypairData(data);
        expect(result.warnings).toHaveLength(0);
      }
    });
  });

  describe('verifyKeypairMatch', () => {
    it('should verify matching public key', () => {
      const result = verifyKeypairMatch(validKeypairData);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should fail for mismatched public key', () => {
      const otherKeypair = Keypair.generate();
      const mismatchedData = {
        ...validKeypairData,
        publicKey: otherKeypair.publicKey.toString(), // Different public key
      };

      const result = verifyKeypairMatch(mismatchedData);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('mismatch'))).toBe(true);
    });

    it('should fail for invalid secret key bytes', () => {
      const invalidData = {
        ...validKeypairData,
        secretKey: Array(64).fill(999), // Invalid bytes (>255)
      };

      const result = verifyKeypairMatch(invalidData);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('Failed to derive'))).toBe(true);
    });
  });

  describe('validateKeypairFile', () => {
    it('should fail for non-existent file', () => {
      const result = validateKeypairFile('/nonexistent/keypair.json');

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('not found'))).toBe(true);
    });

    it('should fail for invalid JSON', () => {
      const invalidJsonPath = path.join(testDir, 'invalid.json');
      fs.writeFileSync(invalidJsonPath, 'not valid json');

      const result = validateKeypairFile(invalidJsonPath);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('parse JSON'))).toBe(true);
    });

    it('should validate correct keypair file', () => {
      fs.writeFileSync(
        validKeypairPath,
        JSON.stringify(validKeypairData, null, 2),
        { mode: 0o600 }
      );

      const result = validateKeypairFile(validKeypairPath);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should warn for insecure file permissions', () => {
      fs.writeFileSync(
        validKeypairPath,
        JSON.stringify(validKeypairData, null, 2),
        { mode: 0o644 } // World-readable
      );

      const result = validateKeypairFile(validKeypairPath);

      expect(result.warnings.some(w => w.includes('permissions'))).toBe(true);
    });

    it('should validate structure and keypair match', () => {
      // Create file with mismatched keys
      const otherKeypair = Keypair.generate();
      const mismatchedData = {
        ...validKeypairData,
        publicKey: otherKeypair.publicKey.toString(),
      };

      fs.writeFileSync(
        validKeypairPath,
        JSON.stringify(mismatchedData, null, 2),
        { mode: 0o600 }
      );

      const result = validateKeypairFile(validKeypairPath);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('mismatch'))).toBe(true);
    });
  });

  describe('loadKeypair', () => {
    it('should throw error for invalid file', () => {
      const invalidPath = path.join(testDir, 'invalid.json');
      fs.writeFileSync(invalidPath, JSON.stringify({ invalid: 'data' }));

      expect(() => loadKeypair(invalidPath)).toThrow('Invalid keypair file');
    });

    it('should load valid keypair', () => {
      fs.writeFileSync(
        validKeypairPath,
        JSON.stringify(validKeypairData, null, 2),
        { mode: 0o600 }
      );

      const keypair = loadKeypair(validKeypairPath);

      expect(keypair).toBeInstanceOf(Keypair);
      expect(keypair.publicKey.toString()).toBe(validKeypairData.publicKey);
    });

    it('should display warnings but not throw', () => {
      // Create file with warnings but valid data
      const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation();

      fs.writeFileSync(
        validKeypairPath,
        JSON.stringify(validKeypairData, null, 2),
        { mode: 0o644 } // Insecure permissions (warning)
      );

      const keypair = loadKeypair(validKeypairPath);

      expect(keypair).toBeInstanceOf(Keypair);
      expect(consoleWarnSpy).toHaveBeenCalled();

      consoleWarnSpy.mockRestore();
    });
  });

  describe('validatePublicKey', () => {
    it('should validate correct public key', () => {
      const result = validatePublicKey(testKeypair.publicKey.toString());

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should fail for invalid public key format', () => {
      const result = validatePublicKey('invalid-public-key');

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('Invalid public key'))).toBe(true);
    });

    it('should fail for empty string', () => {
      const result = validatePublicKey('');

      expect(result.valid).toBe(false);
    });
  });

  describe('isValidSecretKey', () => {
    it('should return true for valid secret key', () => {
      const result = isValidSecretKey(validKeypairData.secretKey);
      expect(result).toBe(true);
    });

    it('should return false for non-array', () => {
      expect(isValidSecretKey('not-an-array' as any)).toBe(false);
    });

    it('should return false for incorrect length', () => {
      expect(isValidSecretKey([1, 2, 3])).toBe(false);
      expect(isValidSecretKey(Array(100).fill(0))).toBe(false);
    });

    it('should return false for invalid bytes', () => {
      const invalidKey = Array(64).fill(0);
      invalidKey[0] = 256; // Invalid byte
      expect(isValidSecretKey(invalidKey)).toBe(false);
    });

    it('should return false for negative bytes', () => {
      const invalidKey = Array(64).fill(0);
      invalidKey[0] = -1;
      expect(isValidSecretKey(invalidKey)).toBe(false);
    });

    it('should return false for non-integer bytes', () => {
      const invalidKey = Array(64).fill(0);
      invalidKey[0] = 1.5;
      expect(isValidSecretKey(invalidKey)).toBe(false);
    });

    it('should accept valid byte range (0-255)', () => {
      const validKey = Array(64).fill(0).map((_, i) => i % 256);
      expect(isValidSecretKey(validKey)).toBe(true);
    });
  });
});
