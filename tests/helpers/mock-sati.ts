/**
 * Mock utilities for SATI SDK
 */

import { Sati } from '@cascade-fyi/sati-sdk';

export interface MockRegisterAgentResult {
  mint: { toString: () => string };
  memberNumber: number;
  signature: string;
}

/**
 * Mock successful SATI registration
 */
export function mockSuccessfulRegistration(
  mint: string = 'MockMintAddress123456789',
  memberNumber: number = 42
): MockRegisterAgentResult {
  return {
    mint: {
      toString: () => mint,
    },
    memberNumber,
    signature: 'mock-transaction-signature-' + Date.now(),
  };
}

/**
 * Mock SATI registration error
 */
export function mockRegistrationError(message: string): Error {
  return new Error(message);
}

/**
 * Mock SATI client with registerAgent method
 */
export function mockSatiClient(result?: MockRegisterAgentResult | Error) {
  const mockRegisterAgent = jest.fn();

  if (result instanceof Error) {
    mockRegisterAgent.mockRejectedValue(result);
  } else {
    mockRegisterAgent.mockResolvedValue(
      result || mockSuccessfulRegistration()
    );
  }

  const mockSati = {
    registerAgent: mockRegisterAgent,
  };

  // Mock the Sati constructor
  jest.spyOn(Sati.prototype, 'registerAgent').mockImplementation(mockRegisterAgent);

  return mockSati;
}

/**
 * Mock SDK initialization error
 */
export function mockSDKInitializationError(): Error {
  return new Error('SDK initialization failed: channel is undefined');
}

/**
 * Mock insufficient balance error
 */
export function mockInsufficientBalanceError(): Error {
  return new Error('Insufficient balance for transaction');
}

/**
 * Restore all SATI mocks
 */
export function restoreSatiMocks() {
  jest.restoreAllMocks();
}
