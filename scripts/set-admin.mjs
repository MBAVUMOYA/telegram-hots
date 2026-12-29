import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

const rl = readline.createInterface({ input, output });

try {
  const username = (await rl.question('Nouvel identifiant administrateur : ')).trim();
  if (!username) {
    console.error('Erreur : identifiant vide.');
    process.exit(1);
  }

  const password = await rl.question('Nouveau mot de passe administrateur : ');
  if (password.length < 8) {
    console.error('Erreur : le mot de passe doit contenir au moins 8 caractères.');
    process.exit(1);
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  const secret = crypto.randomBytes(32).toString('hex');

  const envContent = [
    `ADMIN_USERNAME=${username}`,
    `ADMIN_PASSWORD_HASH=${salt}:${hash}`,
    `SESSION_SECRET=${secret}`,
    '',
  ].join('\n');

  fs.writeFileSync(path.resolve(process.cwd(), '.env'), envContent, 'utf-8');
  console.log('Identifiants enregistrés de manière sécurisée dans .env (mot de passe haché avec scrypt).');
} finally {
  rl.close();
}
