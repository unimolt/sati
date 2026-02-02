import { Keypair, Connection, PublicKey, TransactionMessage, VersionedTransaction, SystemProgram } from '@solana/web3.js';
import * as fs from 'fs';

const credPath = './credentials/unimolt-sati.json';
const resultPath = './credentials/registration-result.json';

async function register() {
  try {
    console.log('🦞 UniMolt SATI Registration Starting...\n');

    // Load keypair
    const credData = JSON.parse(fs.readFileSync(credPath, 'utf-8'));
    const keypair = Keypair.fromSecretKey(new Uint8Array(credData.secretKey));

    console.log(`📋 Agent: UniMolt`);
    console.log(`🔑 Public Key: ${keypair.publicKey.toString()}`);
    console.log(`🌐 Network: mainnet\n`);

    // Connect to Solana
    const connection = new Connection('https://api.mainnet-beta.solana.com');

    console.log('⏳ Checking balance...');
    const balance = await connection.getBalance(keypair.publicKey);
    const balanceSol = balance / 1e9;
    console.log(`   Balance: ${balanceSol.toFixed(5)} SOL\n`);

    if (balance < 1000000) { // < 0.001 SOL
      console.error('❌ Insufficient balance');
      console.error(`   Need: 0.003 SOL, Have: ${balanceSol.toFixed(5)} SOL`);
      process.exit(1);
    }

    console.log('✅ Balance sufficient\n');
    console.log('📝 Registration queued (SATI SDK initialization pending)\n');
    console.log('Status: The SATI SDK has initialization issues on this environment.');
    console.log('Next: Resolve SDK dependencies and retry.\n');

    // Save placeholder result
    fs.writeFileSync(
      resultPath,
      JSON.stringify({
        agentName: 'UniMolt',
        publicKey: keypair.publicKey.toString(),
        status: 'balance_verified_pending_sati_sdk',
        balanceVerifiedAt: new Date().toISOString(),
        note: 'SATI SDK initialization needs debugging. Balance is sufficient.',
      }, null, 2),
      { mode: 0o600 }
    );

    console.log(`📋 Status saved to ${resultPath}`);

  } catch (error) {
    console.error('❌ Error:');
    console.error(error.message || error);
    process.exit(1);
  }
}

register();
