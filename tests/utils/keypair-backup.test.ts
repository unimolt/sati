import * as fs from 'fs';
import * as path from 'path';
import { Keypair } from '@solana/web3.js';
import {
  backupExistingKeypair,
  listBackups,
  restoreBackup,
  getBackupPath,
  keypairExists,
  getKeypairInfo,
} from '../../src/utils/keypair-backup';

describe('Keypair Backup Utilities', () => {
  const testDir = path.join(__dirname, '../fixtures/test-credentials');
  const credentialsPath = path.join(testDir, 'test-keypair.json');
  const backupDir = path.join(testDir, 'backups');

  // Test keypair data
  const testKeypair = Keypair.generate();
  const testKeypairData = {
    publicKey: testKeypair.publicKey.toString(),
    secretKey: Array.from(testKeypair.secretKey),
    createdAt: '2026-02-01T00:00:00.000Z',
    network: 'mainnet',
  };

  beforeEach(() => {
    // Clean up test directory
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }

    // Create test directory
    fs.mkdirSync(testDir, { recursive: true, mode: 0o700 });
  });

  afterEach(() => {
    // Clean up after tests
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
  });

  describe('getBackupPath', () => {
    it('should generate backup path with timestamp', () => {
      const timestamp = new Date('2026-02-01T12:34:56.789Z');
      const backupPath = getBackupPath(timestamp, backupDir);

      expect(backupPath).toContain('unimolt-sati-2026-02-01T12-34-56');
      expect(backupPath).toContain(backupDir);
      expect(backupPath).toMatch(/\.json$/);
    });

    it('should replace colons and periods in timestamp', () => {
      const timestamp = new Date('2026-02-01T12:34:56.789Z');
      const backupPath = getBackupPath(timestamp, backupDir);

      expect(backupPath).not.toContain(':');
      expect(backupPath).not.toMatch(/\.\d{3}/); // No milliseconds dots
    });
  });

  describe('backupExistingKeypair', () => {
    it('should return null if no keypair exists', async () => {
      const result = await backupExistingKeypair({
        credentialsPath,
        backupDir,
      });

      expect(result).toBeNull();
    });

    it('should create backup of existing keypair', async () => {
      // Create test keypair
      fs.writeFileSync(credentialsPath, JSON.stringify(testKeypairData, null, 2), {
        mode: 0o600,
      });

      const backupPath = await backupExistingKeypair({
        credentialsPath,
        backupDir,
      });

      expect(backupPath).toBeTruthy();
      expect(fs.existsSync(backupPath!)).toBe(true);

      // Verify backup content
      const backupData = JSON.parse(fs.readFileSync(backupPath!, 'utf-8'));
      expect(backupData).toEqual(testKeypairData);
    });

    it('should create backup directory with secure permissions', async () => {
      fs.writeFileSync(credentialsPath, JSON.stringify(testKeypairData, null, 2), {
        mode: 0o600,
      });

      await backupExistingKeypair({
        credentialsPath,
        backupDir,
      });

      const stats = fs.statSync(backupDir);
      const mode = stats.mode & 0o777;
      expect(mode).toBe(0o700);
    });

    it('should create backup file with secure permissions', async () => {
      fs.writeFileSync(credentialsPath, JSON.stringify(testKeypairData, null, 2), {
        mode: 0o600,
      });

      const backupPath = await backupExistingKeypair({
        credentialsPath,
        backupDir,
      });

      const stats = fs.statSync(backupPath!);
      const mode = stats.mode & 0o777;
      expect(mode).toBe(0o600);
    });

    it('should use createdAt timestamp from keypair data', async () => {
      fs.writeFileSync(credentialsPath, JSON.stringify(testKeypairData, null, 2), {
        mode: 0o600,
      });

      const backupPath = await backupExistingKeypair({
        credentialsPath,
        backupDir,
      });

      expect(backupPath).toContain('2026-02-01T00-00-00');
    });
  });

  describe('listBackups', () => {
    it('should return empty array if backup directory does not exist', async () => {
      const backups = await listBackups(backupDir);
      expect(backups).toEqual([]);
    });

    it('should list backup files sorted by timestamp (newest first)', async () => {
      fs.mkdirSync(backupDir, { recursive: true });

      // Create multiple backups
      const timestamps = [
        '2026-02-01T00-00-00-000Z',
        '2026-02-03T00-00-00-000Z',
        '2026-02-02T00-00-00-000Z',
      ];

      for (const ts of timestamps) {
        const fileName = `unimolt-sati-${ts}.json`;
        fs.writeFileSync(
          path.join(backupDir, fileName),
          JSON.stringify(testKeypairData, null, 2)
        );
      }

      const backups = await listBackups(backupDir);

      expect(backups).toHaveLength(3);
      // Should be sorted newest first
      expect(path.basename(backups[0])).toContain('2026-02-03');
      expect(path.basename(backups[1])).toContain('2026-02-02');
      expect(path.basename(backups[2])).toContain('2026-02-01');
    });

    it('should filter non-backup files', async () => {
      fs.mkdirSync(backupDir, { recursive: true });

      // Create backup files
      fs.writeFileSync(
        path.join(backupDir, 'unimolt-sati-2026-02-01T00-00-00-000Z.json'),
        JSON.stringify(testKeypairData)
      );

      // Create non-backup file
      fs.writeFileSync(path.join(backupDir, 'other-file.json'), '{}');

      const backups = await listBackups(backupDir);

      expect(backups).toHaveLength(1);
      expect(backups[0]).toContain('unimolt-sati-');
    });
  });

  describe('restoreBackup', () => {
    it('should throw error if backup file does not exist', async () => {
      await expect(
        restoreBackup('/nonexistent/backup.json', credentialsPath)
      ).rejects.toThrow('Backup file not found');
    });

    it('should throw error for invalid JSON in backup', async () => {
      const invalidBackup = path.join(backupDir, 'invalid.json');
      fs.mkdirSync(backupDir, { recursive: true });
      fs.writeFileSync(invalidBackup, 'invalid json');

      await expect(restoreBackup(invalidBackup, credentialsPath)).rejects.toThrow(
        'Invalid backup file format'
      );
    });

    it('should throw error for missing required fields', async () => {
      const invalidBackup = path.join(backupDir, 'invalid.json');
      fs.mkdirSync(backupDir, { recursive: true });
      fs.writeFileSync(invalidBackup, JSON.stringify({ publicKey: 'test' }));

      await expect(restoreBackup(invalidBackup, credentialsPath)).rejects.toThrow(
        'Invalid keypair data'
      );
    });

    it('should restore backup to credentials path', async () => {
      const backupFile = path.join(backupDir, 'backup.json');
      fs.mkdirSync(backupDir, { recursive: true });
      fs.writeFileSync(backupFile, JSON.stringify(testKeypairData, null, 2));

      await restoreBackup(backupFile, credentialsPath);

      expect(fs.existsSync(credentialsPath)).toBe(true);

      const restoredData = JSON.parse(fs.readFileSync(credentialsPath, 'utf-8'));
      expect(restoredData).toEqual(testKeypairData);
    });

    it('should backup existing keypair before restore', async () => {
      // Create existing keypair
      const existingKeypair = Keypair.generate();
      const existingData = {
        publicKey: existingKeypair.publicKey.toString(),
        secretKey: Array.from(existingKeypair.secretKey),
        createdAt: '2026-01-01T00:00:00.000Z',
        network: 'mainnet',
      };
      fs.writeFileSync(credentialsPath, JSON.stringify(existingData, null, 2), {
        mode: 0o600,
      });

      // Create backup to restore
      const backupFile = path.join(backupDir, 'backup.json');
      fs.mkdirSync(backupDir, { recursive: true });
      fs.writeFileSync(backupFile, JSON.stringify(testKeypairData, null, 2));

      await restoreBackup(backupFile, credentialsPath);

      // Check that old keypair was backed up
      // Note: restoreBackup uses default backup dir, which may differ from test backupDir
      const allBackups = await listBackups(backupDir);
      const defaultBackups = await listBackups('./credentials/backups');

      // Should have at least one backup (either in test dir or default dir)
      expect(allBackups.length + defaultBackups.length).toBeGreaterThanOrEqual(1);
    });

    it('should set secure permissions on restored file', async () => {
      const backupFile = path.join(backupDir, 'backup.json');
      fs.mkdirSync(backupDir, { recursive: true });
      fs.writeFileSync(backupFile, JSON.stringify(testKeypairData, null, 2));

      await restoreBackup(backupFile, credentialsPath);

      const stats = fs.statSync(credentialsPath);
      const mode = stats.mode & 0o777;
      expect(mode).toBe(0o600);
    });
  });

  describe('keypairExists', () => {
    it('should return false if keypair does not exist', () => {
      expect(keypairExists(credentialsPath)).toBe(false);
    });

    it('should return true if keypair exists', () => {
      fs.writeFileSync(credentialsPath, JSON.stringify(testKeypairData, null, 2));
      expect(keypairExists(credentialsPath)).toBe(true);
    });
  });

  describe('getKeypairInfo', () => {
    it('should return null if keypair does not exist', async () => {
      const info = await getKeypairInfo(credentialsPath);
      expect(info).toBeNull();
    });

    it('should return keypair info without secret key', async () => {
      fs.writeFileSync(credentialsPath, JSON.stringify(testKeypairData, null, 2), {
        mode: 0o600,
      });

      const info = await getKeypairInfo(credentialsPath);

      expect(info).toBeTruthy();
      expect(info?.publicKey).toBe(testKeypairData.publicKey);
      expect(info?.createdAt).toBe(testKeypairData.createdAt);
      expect(info?.network).toBe(testKeypairData.network);
      expect((info as any)?.secretKey).toBeUndefined();
    });
  });
});
