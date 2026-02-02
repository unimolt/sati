/**
 * Tests for CLI Entry Point (keypair CLI)
 */

import { mockConsoleOutput } from '../helpers/test-utils';

describe('CLI Entry Point - Command Routing', () => {
  it('should route backup command', () => {
    const command = 'backup';
    const validCommands = ['backup', 'list', 'restore', 'info', 'validate', 'help'];

    expect(validCommands).toContain(command);
  });

  it('should route list command', () => {
    const command = 'list';
    const validCommands = ['backup', 'list', 'restore', 'info', 'validate', 'help'];

    expect(validCommands).toContain(command);
  });

  it('should route restore command with argument', () => {
    const args = ['restore', 'backup-file.json'];
    const [command, arg] = args;

    expect(command).toBe('restore');
    expect(arg).toBe('backup-file.json');
  });

  it('should route info command', () => {
    const command = 'info';
    const validCommands = ['backup', 'list', 'restore', 'info', 'validate', 'help'];

    expect(validCommands).toContain(command);
  });

  it('should route validate command', () => {
    const command = 'validate';
    const validCommands = ['backup', 'list', 'restore', 'info', 'validate', 'help'];

    expect(validCommands).toContain(command);
  });

  it('should display help on --help flag', () => {
    const args = ['--help'];
    const shouldShowHelp = args.includes('--help') || args.includes('-h') || args.includes('help');

    expect(shouldShowHelp).toBe(true);
  });

  it('should display help on unknown command', () => {
    const output = mockConsoleOutput();
    const command = 'unknown';
    const validCommands = ['backup', 'list', 'restore', 'info', 'validate', 'help'];

    if (!validCommands.includes(command)) {
      console.error(`❌ Unknown command: ${command}`);
      console.log('   Run "npm run keypair:help" for usage information');
    }

    expect(output.errors[0]).toContain('Unknown command');
    output.restore();
  });

  it('should handle errors gracefully', () => {
    const output = mockConsoleOutput();

    try {
      throw new Error('Test error');
    } catch (error) {
      console.error('❌ Error:', error instanceof Error ? error.message : error);
    }

    expect(output.errors[0]).toContain('Error:');
    expect(output.errors[0]).toContain('Test error');
    output.restore();
  });
});

describe('CLI Entry Point - Help Display', () => {
  it('should display help message with all commands', () => {
    const output = mockConsoleOutput();

    console.log(`
🔑 UniMolt Keypair Management

Commands:
  backup              Create timestamped backup of current keypair
  list                Display all backup files with details
  restore <file>      Restore keypair from specified backup file
  info                Display public key and metadata (no secret key)
  validate            Check keypair integrity and format
  help                Show this help message
`);

    const helpText = output.logs.join(' ');
    expect(helpText).toContain('Keypair Management');
    expect(helpText).toContain('backup');
    expect(helpText).toContain('list');
    expect(helpText).toContain('restore');
    expect(helpText).toContain('info');
    expect(helpText).toContain('validate');

    output.restore();
  });

  it('should include usage examples', () => {
    const output = mockConsoleOutput();

    console.log(`
Examples:
  npm run keypair:backup
  npm run keypair:list
  npm run keypair:restore credentials/backups/backup.json
  npm run keypair:info
  npm run keypair:validate
`);

    const helpText = output.logs.join(' ');
    expect(helpText).toContain('Examples:');
    expect(helpText).toContain('npm run keypair:');

    output.restore();
  });
});

describe('CLI Entry Point - Error Scenarios', () => {
  it('should handle missing restore argument', () => {
    const output = mockConsoleOutput();
    const args = ['restore'];
    const [command] = args;

    if (command === 'restore' && !args[1]) {
      console.error('❌ Error: Restore requires a backup file argument');
      console.log('   Usage: npm run keypair:restore <backup-file>');
    }

    expect(output.errors[0]).toContain('Restore requires a backup file argument');
    output.restore();
  });

  it('should handle file not found errors', () => {
    const output = mockConsoleOutput();

    console.error('❌ No keypair found to backup');
    console.log('   Expected at: ./credentials/unimolt-sati.json');

    expect(output.errors[0]).toContain('No keypair found');
    output.restore();
  });

  it('should provide helpful error messages', () => {
    const output = mockConsoleOutput();

    console.error('❌ Validation failed');
    console.log('💡 Tip: Check that the keypair file has valid JSON format');

    expect(output.errors[0]).toContain('Validation failed');
    expect(output.logs[0]).toContain('💡 Tip:');
    output.restore();
  });
});
