/**
 * Mock utilities for Solana RPC and Connection
 */

import { Connection, PublicKey, LAMPORTS_PER_SOL } from '@solana/web3.js';

/**
 * Mock successful balance query
 */
export function mockGetBalance(balance: number) {
  return jest.spyOn(Connection.prototype, 'getBalance').mockResolvedValue(
    balance * LAMPORTS_PER_SOL
  );
}

/**
 * Mock balance query with error
 */
export function mockGetBalanceError(error: Error) {
  return jest.spyOn(Connection.prototype, 'getBalance').mockRejectedValue(error);
}

/**
 * Mock successful transaction confirmation
 */
export function mockSuccessfulTransaction(signature: string) {
  return {
    signature,
    confirmations: 1,
    slot: 123456,
  };
}

/**
 * Mock failed transaction
 */
export function mockFailedTransaction(error: Error) {
  throw error;
}

/**
 * Mock Connection instance with configurable responses
 */
export function createMockConnection(overrides: Partial<Connection> = {}): Connection {
  const defaultConnection = {
    getBalance: jest.fn().mockResolvedValue(100 * LAMPORTS_PER_SOL),
    getAccountInfo: jest.fn().mockResolvedValue(null),
    getLatestBlockhash: jest.fn().mockResolvedValue({
      blockhash: 'mock-blockhash',
      lastValidBlockHeight: 1000000,
    }),
    sendTransaction: jest.fn().mockResolvedValue('mock-signature'),
    confirmTransaction: jest.fn().mockResolvedValue({
      value: { err: null },
    }),
    ...overrides,
  };

  return defaultConnection as unknown as Connection;
}

/**
 * Restore all Solana mocks
 */
export function restoreSolanaMocks() {
  jest.restoreAllMocks();
}
