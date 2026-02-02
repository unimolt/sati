import { Keypair, PublicKey } from '@solana/web3.js';
import * as fs from 'fs';

export interface KeypairData {
  publicKey: string;
  secretKey: number[];
  createdAt?: string;
  network?: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * Validate keypair data structure
 */
export function validateKeypairData(data: any): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Check required fields
  if (!data) {
    errors.push('Keypair data is null or undefined');
    return { valid: false, errors, warnings };
  }

  if (!data.publicKey || typeof data.publicKey !== 'string') {
    errors.push('Missing or invalid publicKey field');
  }

  if (!data.secretKey || !Array.isArray(data.secretKey)) {
    errors.push('Missing or invalid secretKey field');
  } else if (data.secretKey.length !== 64) {
    errors.push(`Invalid secretKey length: expected 64 bytes, got ${data.secretKey.length}`);
  }

  // Check optional fields
  if (data.createdAt && typeof data.createdAt !== 'string') {
    warnings.push('createdAt field should be a string (ISO 8601 timestamp)');
  }

  if (data.network && !['mainnet', 'devnet', 'testnet'].includes(data.network)) {
    warnings.push(`Unknown network: ${data.network} (expected mainnet, devnet, or testnet)`);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Verify that the public key matches the secret key
 */
export function verifyKeypairMatch(data: KeypairData): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  try {
    // Reconstruct keypair from secret key
    const secretKeyArray = new Uint8Array(data.secretKey);
    const keypair = Keypair.fromSecretKey(secretKeyArray);

    // Compare public keys
    const derivedPublicKey = keypair.publicKey.toString();
    if (derivedPublicKey !== data.publicKey) {
      errors.push(
        `Public key mismatch: stored=${data.publicKey}, derived=${derivedPublicKey}`
      );
    }
  } catch (error) {
    errors.push(`Failed to derive keypair: ${error}`);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Validate a keypair file
 */
export function validateKeypairFile(filePath: string): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Check if file exists
  if (!fs.existsSync(filePath)) {
    errors.push(`File not found: ${filePath}`);
    return { valid: false, errors, warnings };
  }

  // Check file permissions (should be 0o600)
  try {
    const stats = fs.statSync(filePath);
    const mode = stats.mode & 0o777;
    if (mode !== 0o600) {
      warnings.push(
        `Insecure file permissions: ${mode.toString(8)} (should be 600). ` +
        `Run: chmod 600 ${filePath}`
      );
    }
  } catch (error) {
    warnings.push(`Could not check file permissions: ${error}`);
  }

  // Read and parse file
  let data: any;
  try {
    const fileContent = fs.readFileSync(filePath, 'utf-8');
    data = JSON.parse(fileContent);
  } catch (error) {
    errors.push(`Failed to parse JSON: ${error}`);
    return { valid: false, errors, warnings };
  }

  // Validate structure
  const structureResult = validateKeypairData(data);
  errors.push(...structureResult.errors);
  warnings.push(...structureResult.warnings);

  if (errors.length > 0) {
    return { valid: false, errors, warnings };
  }

  // Verify keypair match
  const matchResult = verifyKeypairMatch(data);
  errors.push(...matchResult.errors);
  warnings.push(...matchResult.warnings);

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Load and validate a keypair from file
 * @throws Error if validation fails
 */
export function loadKeypair(filePath: string): Keypair {
  const result = validateKeypairFile(filePath);

  if (!result.valid) {
    throw new Error(
      `Invalid keypair file:\n  ${result.errors.join('\n  ')}`
    );
  }

  // Display warnings if any
  if (result.warnings.length > 0) {
    console.warn('⚠️  Keypair validation warnings:');
    result.warnings.forEach(warning => console.warn(`  - ${warning}`));
  }

  // Load keypair
  const data: KeypairData = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  return Keypair.fromSecretKey(new Uint8Array(data.secretKey));
}

/**
 * Validate that a public key string is valid
 */
export function validatePublicKey(publicKeyString: string): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  try {
    new PublicKey(publicKeyString);
  } catch (error) {
    errors.push(`Invalid public key format: ${error}`);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Check if a secret key array is valid
 */
export function isValidSecretKey(secretKey: number[]): boolean {
  if (!Array.isArray(secretKey)) {
    return false;
  }

  if (secretKey.length !== 64) {
    return false;
  }

  // Check if all elements are valid bytes (0-255)
  return secretKey.every(byte => Number.isInteger(byte) && byte >= 0 && byte <= 255);
}

/**
 * Display validation result in a user-friendly format
 */
export function displayValidationResult(
  result: ValidationResult,
  filePath?: string
): void {
  if (result.valid) {
    console.log('✅ Keypair is valid');
  } else {
    console.error('❌ Keypair validation failed');
  }

  if (filePath) {
    console.log(`   File: ${filePath}`);
  }

  if (result.errors.length > 0) {
    console.error('\nErrors:');
    result.errors.forEach(error => console.error(`  ❌ ${error}`));
  }

  if (result.warnings.length > 0) {
    console.warn('\nWarnings:');
    result.warnings.forEach(warning => console.warn(`  ⚠️  ${warning}`));
  }
}
