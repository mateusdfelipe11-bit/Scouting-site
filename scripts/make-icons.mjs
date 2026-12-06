// Regera os ícones provisórios (requer o pacote "sharp", não incluído no projeto).
import sharp from 'sharp';
const svg = (size) => Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#0b0f14"/>
  <text x="256" y="296" font-family="sans-serif" font-size="116" font-weight="700" text-anchor="middle" fill="#fbbf24">SBSS</text></svg>`);
for (const [name, size] of [['icon-192', 192], ['icon-512', 512], ['icon-maskable-512', 512]]) {
  await sharp(svg(size)).png().toFile(`public/${name}.png`);
}
