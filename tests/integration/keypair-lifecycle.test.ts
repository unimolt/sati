import * as fs from 'fs';
import * as path from 'path';
import { Keypair } from '@solana/web3.js';
import {
  backupExistingKeypair,
  restoreBackup,
  listBackups,
  keypairExists,
} from '../../src/utils/keypair-backup';
import { validateKeypairFile, loadKeypair } from '../../src/utils/keypair-validation';

describe('Keypair Lifecycle Integration Tests', () => {
  const testDir = path.join(__dirname, '../fixtures/integration-test');
  const credentialsPath = path.join(testDir, 'keypair.json');
  const backupDir = path.join(testDir, 'backups');

  beforeEach(() => {
    // Clean test directory
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
    fs.mkdirSync(testDir, { recursive: true, mode: 0o700 });
  });

  afterEach(() => {
    // Clean up
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
  });

  describe('Full lifecycle: generate → backup → restore', () => {
    it('should complete full lifecycle successfully', async () => {
      // 1. Generate initial keypair
      const keypair1 = Keypair.generate();
      const keypairData1 = {
        publicKey: keypair1.publicKey.toString(),
        secretKey: Array.from(keypair1.secretKey),
        createdAt: new Date().toISOString(),
        network: 'mainnet',
      };

      fs.writeFileSync(credentialsPath, JSON.stringify(keypairData1, null, 2), {
        mode: 0o600,
      });

      // Verify it exists
      expect(keypairExists(credentialsPath)).toBe(true);

      // 2. Validate initial keypair
      let validation = validateKeypairFile(credentialsPath);
      expect(validation.valid).toBe(true);

      // 3. Create backup
      const backupPath = await backupExistingKeypair({
        credentialsPath,
        backupDir,
      });

      expect(backupPath).toBeTruthy();
      expect(fs.existsSync(backupPath!)).toBe(true);

      // 4. Generate new keypair (overwrite)
      const keypair2 = Keypair.generate();
      const keypairData2 = {
        publicKey: keypair2.publicKey.toString(),
        secretKey: Array.from(keypair2.secretKey),
        createdAt: new Date().toISOString(),
        network: 'mainnet',
      };

      fs.writeFileSync(credentialsPath, JSON.stringify(keypairData2, null, 2), {
        mode: 0o600,
      });

      // Verify new keypair is different
      const currentData = JSON.parse(fs.readFileSync(credentialsPath, 'utf-8'));
      expect(currentData.publicKey).toBe(keypair2.publicKey.toString());
      expect(currentData.publicKey).not.toBe(keypair1.publicKey.toString());

      // 5. List backups
      const backups = await listBackups(backupDir);
      expect(backups.length).toBeGreaterThan(0);

      // 6. Restore from backup
      await restoreBackup(backupPath!, credentialsPath);

      // 7. Verify restored keypair matches original
      const restoredData = JSON.parse(fs.readFileSync(credentialsPath, 'utf-8'));
      expect(restoredData.publicKey).toBe(keypair1.publicKey.toString());
      expect(restoredData.secretKey).toEqual(Array.from(keypair1.secretKey));

      // 8. Validate restored keypair
      validation = validateKeypairFile(credentialsPath);
      expect(validation.valid).toBe(true);

      // 9. Load and use restored keypair
      const loadedKeypair = loadKeypair(credentialsPath);
      expect(loadedKeypair.publicKey.toString()).toBe(keypair1.publicKey.toString());
    });
  });

  describe('Multiple backup and restore cycles', () => {
    it('should handle multiple backup/restore cycles', async () => {
      const keypairs: Keypair[] = [];

      // Generate and backup 3 different keypairs
      for (let i = 0; i < 3; i++) {
        const keypair = Keypair.generate();
        keypairs.push(keypair);

        const keypairData = {
          publicKey: keypair.publicKey.toString(),
          secretKey: Array.from(keypair.secretKey),
          createdAt: new Date(Date.now() + i * 1000).toISOString(), // Different timestamps
          network: 'mainnet',
        };

        fs.writeFileSync(credentialsPath, JSON.stringify(keypairData, null, 2), {
          mode: 0o600,
        });

        // Backup each one
        await backupExistingKeypair({ credentialsPath, backupDir });

        // Small delay to ensure different timestamps
        await new Promise(resolve => setTimeout(resolve, 10));
      }

      // Should have 3 backups
      const backups = await listBackups(backupDir);
      expect(backups.length).toBeGreaterThanOrEqual(3);

      // Restore oldest backup (last in sorted list)
      await restoreBackup(backups[backups.length - 1], credentialsPath);

      const restoredData = JSON.parse(fs.readFileSync(credentialsPath, 'utf-8'));
      expect(restoredData.publicKey).toBe(keypairs[0].publicKey.toString());
    });
  });

  describe('Credentials directory creation', () => {
    it('should create credentials directory with correct permissions', async () => {
      const newCredPath = path.join(testDir, 'new-creds', 'keypair.json');
      const keypair = Keypair.generate();
      const keypairData = {
        publicKey: keypair.publicKey.toString(),
        secretKey: Array.from(keypair.secretKey),
        createdAt: new Date().toISOString(),
        network: 'mainnet',
      };

      // Create directory structure
      const credDir = path.dirname(newCredPath);
      fs.mkdirSync(credDir, { recursive: true, mode: 0o700 });

      // Write keypair
      fs.writeFileSync(newCredPath, JSON.stringify(keypairData, null, 2), {
        mode: 0o600,
      });

      // Verify directory permissions
      const dirStats = fs.statSync(credDir);
      expect((dirStats.mode & 0o777)).toBe(0o700);

      // Verify file permissions
      const fileStats = fs.statSync(newCredPath);
      expect((fileStats.mode & 0o777)).toBe(0o600);
    });
  });

  describe('Backup directory permissions', () => {
    it('should create backup directory with secure permissions', async () => {
      const keypair = Keypair.generate();
      const keypairData = {
        publicKey: keypair.publicKey.toString(),
        secretKey: Array.from(keypair.secretKey),
        createdAt: new Date().toISOString(),
        network: 'mainnet',
      };

      fs.writeFileSync(credentialsPath, JSON.stringify(keypairData, null, 2), {
        mode: 0o600,
      });

      await backupExistingKeypair({ credentialsPath, backupDir });

      // Verify backup directory permissions
      const stats = fs.statSync(backupDir);
      expect((stats.mode & 0o777)).toBe(0o700);
    });
  });

  describe('Error recovery', () => {
    it('should handle corrupted current keypair gracefully', async () => {
      // Create valid backup first
      const validKeypair = Keypair.generate();
      const validData = {
        publicKey: validKeypair.publicKey.toString(),
        secretKey: Array.from(validKeypair.secretKey),
        createdAt: new Date().toISOString(),
        network: 'mainnet',
      };

      fs.writeFileSync(credentialsPath, JSON.stringify(validData, null, 2), {
        mode: 0o600,
      });

      const backupPath = await backupExistingKeypair({ credentialsPath, backupDir });

      // Corrupt current keypair
      fs.writeFileSync(credentialsPath, 'corrupted data', { mode: 0o600 });

      // Validate should fail
      const validation = validateKeypairFile(credentialsPath);
      expect(validation.valid).toBe(false);

      // Restore from backup
      await restoreBackup(backupPath!, credentialsPath);

      // Validate should now pass
      const newValidation = validateKeypairFile(credentialsPath);
      expect(newValidation.valid).toBe(true);
    });
  });

  describe('JSON structure validation', () => {
    it('should verify correct JSON structure after backup/restore', async () => {
      const keypair = Keypair.generate();
      const keypairData = {
        publicKey: keypair.publicKey.toString(),
        secretKey: Array.from(keypair.secretKey),
        createdAt: '2026-02-01T00:00:00.000Z',
        network: 'mainnet',
      };

      fs.writeFileSync(credentialsPath, JSON.stringify(keypairData, null, 2), {
        mode: 0o600,
      });

      const backupPath = await backupExistingKeypair({ credentialsPath, backupDir });

      // Read backup and verify structure
      const backupData = JSON.parse(fs.readFileSync(backupPath!, 'utf-8'));
      expect(backupData).toHaveProperty('publicKey');
      expect(backupData).toHaveProperty('secretKey');
      expect(backupData).toHaveProperty('createdAt');
      expect(backupData).toHaveProperty('network');

      expect(Array.isArray(backupData.secretKey)).toBe(true);
      expect(backupData.secretKey.length).toBe(64);

      // Restore and verify
      await restoreBackup(backupPath!, credentialsPath);

      const restoredData = JSON.parse(fs.readFileSync(credentialsPath, 'utf-8'));
      expect(restoredData).toEqual(keypairData);
    });
  });
});
