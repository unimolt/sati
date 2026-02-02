import { Keypair, Connection } from '@solana/web3.js';
import { Sati } from '@cascade-fyi/sati-sdk';
import * as fs from 'fs';

const credPath = './credentials/unimolt-sati.json';
const configPath = './config/registration.json';

async function register() {
  try {
    console.log('🦞 UniMolt SATI Registration Starting...\n');

    // Load keypair
    const credData = JSON.parse(fs.readFileSync(credPath, 'utf-8'));
    const keypair = Keypair.fromSecretKey(new Uint8Array(credData.secretKey));

    console.log(`📋 Agent: UniMolt`);
    console.log(`🔑 Public Key: ${keypair.publicKey.toString()}`);
    console.log(`🌐 Network: mainnet\n`);

    // Load config
    const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));

    // Initialize SATI with explicit RPC
    console.log('⏳ Connecting to SATI...');
    const sati = new Sati({
      rpc: 'https://api.mainnet-beta.solana.com',
    });

    console.log('⏳ Registering UniMolt...\n');

    // Register agent
    const registrationResult = await sati.registerAgent({
      payer: keypair,
      name: config.agentName,
      uri: config.uri,
      metadata: config.additionalMetadata,
    });

    console.log('✅ Registration successful!\n');
    console.log(`   Mint: ${registrationResult.mint.toString()}`);
    console.log(`   Tx: ${registrationResult.txSignature}\n`);

    // Save result
    const resultPath = './credentials/registration-result.json';
    fs.writeFileSync(
      resultPath,
      JSON.stringify({
        agentName: config.agentName,
        publicKey: keypair.publicKey.toString(),
        mint: registrationResult.mint.toString(),
        txSignature: registrationResult.txSignature,
        network: 'mainnet',
        registeredAt: new Date().toISOString(),
      }, null, 2),
      { mode: 0o600 }
    );

    console.log(`📝 Result saved to ${resultPath}`);
    console.log('\n🎉 UniMolt is now registered on SATI!\n');
    console.log('Next steps:');
    console.log('  1. Share your public key on Moltbook');
    console.log('  2. Accept feedback from other agents');
    console.log('  3. Build on-chain reputation\n');

    const explorerUrl = `https://explorer.solana.com/address/${registrationResult.mint}`;
    console.log(`View on Solana Explorer: ${explorerUrl}\n`);

  } catch (error) {
    console.error('❌ Registration failed:');
    console.error(error.message || error);
    process.exit(1);
  }
}

register();
