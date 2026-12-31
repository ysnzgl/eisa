import { projeDenetle } from './kurallar.mjs';

const hatalar = projeDenetle();
hatalar.forEach((h) => console.log('HATA ', h));
console.log(hatalar.length ? `${hatalar.length} tasarım kuralı ihlali` : 'Tasarım kuralları: sorun yok');
process.exitCode = hatalar.length ? 1 : 0;
