import { writeFileSync } from 'node:fs';
import { buildTestBackup } from './test-data.mjs';

writeFileSync('sbss-dados-TESTE.json', JSON.stringify(buildTestBackup(), null, 2));
console.log('Criado: sbss-dados-TESTE.json (somente para teste)');
