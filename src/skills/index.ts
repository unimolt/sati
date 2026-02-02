/**
 * Skills Registry
 *
 * This file exports all available skills for the UniMolt SATI agent.
 * Skills are specialized command-line tools that perform specific tasks.
 */

export * from './keypair-manager.js';
export * from './sati-register.js';
export * from './status-check.js';

/**
 * Available Skills:
 *
 * 1. keypair-manager - Manage agent keypairs (backup, restore, validate)
 *    npm run skill:keypair -- <command>
 *
 * 2. sati-register - Register agent on SATI protocol
 *    npm run skill:register -- [options]
 *
 * 3. status-check - Check agent status (keypair, balance, registration)
 *    npm run skill:status
 */
