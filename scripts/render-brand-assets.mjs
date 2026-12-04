import sharp from 'sharp';
import fs from 'fs';

const bgSvg = fs.readFileSync('assets/icon-background.svg');
const fgSvg = fs.readFileSync('assets/icon-foreground.svg');

// 1. Adaptive icon background & foreground (1024x1024)
await sharp(bgSvg).resize(1024, 1024).png().toFile('assets/icon-background.png');
await sharp(fgSvg).resize(1024, 1024).png().toFile('assets/icon-foreground.png');

// 2. Combined standalone icon (1024x1024)
await sharp(bgSvg)
  .resize(1024, 1024)
  .composite([{ input: await sharp(fgSvg).resize(1024, 1024).png().toBuffer() }])
  .png()
  .toFile('assets/icon-only.png');

// 3. Light-theme Splash Screen (2732x2732) with centered emblem
const centeredLogo = await sharp('assets/icon-only.png')
  .resize(620, 620)
  .png()
  .toBuffer();

await sharp({
  create: {
    width: 2732,
    height: 2732,
    channels: 4,
    background: { r: 244, g: 249, b: 255, alpha: 1 },
  },
})
  .composite([{ input: centeredLogo, gravity: 'center' }])
  .png()
  .toFile('assets/splash.png');

fs.copyFileSync('assets/splash.png', 'assets/splash-dark.png');
console.log('Generated PNG icon & splash assets successfully.');
