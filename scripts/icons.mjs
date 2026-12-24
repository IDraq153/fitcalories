// Genera los íconos de la app: npm run icons (necesita playwright-core y Chrome).
import { chromium } from 'playwright-core'

// Un plato visto desde arriba con los tres macros. `k` encoge el dibujo para el ícono maskable.
const svg = (s, k) => {
  const c = 2 * Math.PI * 92
  const arc = (color, from, len) =>
    `<circle cx="256" cy="256" r="92" fill="none" stroke="${color}" stroke-width="52"
      stroke-dasharray="${len * c - 10} ${c}" stroke-dashoffset="${-from * c}" transform="rotate(-90 256 256)"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 512 512">
<rect width="512" height="512" fill="#191919"/>
<g transform="translate(256 256) scale(${k}) translate(-256 -256)">
<circle cx="256" cy="256" r="190" fill="#ebebea"/><circle cx="256" cy="256" r="146" fill="#191919"/>
${arc('#338ced', 0, 0.3)}${arc('#e76624', 0.3, 0.45)}${arc('#00a888', 0.75, 0.25)}
</g></svg>`
}

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome' })
const page = await browser.newPage()
for (const [file, size, k] of [
  ['icon-192.png', 192, 1.08],
  ['icon-512.png', 512, 1.08],
  ['icon-maskable-512.png', 512, 0.92],
  ['apple-touch-icon.png', 180, 1.04],
]) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<body style="margin:0">${svg(size, k)}</body>`)
  await page.screenshot({ path: `public/${file}` })
}
await browser.close()
