import { Keypair } from '@solana/web3.js';
import * as fs from 'fs';

const keypair = Keypair.generate();

console.log('\n🔑 UniMolt Solana Keypair\n');
console.log('Public Key:');
console.log(`  ${keypair.publicKey.toString()}\n`);

const credDir = './credentials';
if (!fs.existsSync(credDir)) {
  fs.mkdirSync(credDir, { recursive: true, mode: 0o700 });
}

const credPath = `${credDir}/unimolt-sati.json`;
fs.writeFileSync(
  credPath,
  JSON.stringify({
    publicKey: keypair.publicKey.toString(),
    secretKey: Array.from(keypair.secretKey),
    createdAt: new Date().toISOString(),
    network: 'mainnet',
  }, null, 2),
  { mode: 0o600 }
);

console.log(`✅ Keypair saved to ${credPath}`);
console.log('⚠️  KEEP THIS FILE SECURE\n');
