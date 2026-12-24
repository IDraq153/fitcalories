// Genera src/data/foods.ts a partir de data/alimentos.csv: npm run foods
// El id es el número de fila (desde 1), igual que el identity de Supabase al importar el CSV.
import { readFileSync, writeFileSync } from 'node:fs'

const parse = (line) => {
  const out = ['']
  let quoted = false
  for (const ch of line) {
    if (ch === '"') quoted = !quoted
    else if (ch === ',' && !quoted) out.push('')
    else out[out.length - 1] += ch
  }
  return out
}

const [header, ...rows] = readFileSync('data/alimentos.csv', 'utf8').trim().split(/\r?\n/).map(parse)
const numeric = new Set(['porcion_g', 'kcal_100g', 'kcal_porcion', 'proteina_g', 'carbohidratos_g', 'grasa_g'])
const foods = rows.map((r, i) => ({
  id: i + 1,
  ...Object.fromEntries(header.map((h, j) => [h, numeric.has(h) ? Number(r[j]) : r[j] === '—' ? '' : r[j]])),
}))
writeFileSync(
  'src/data/foods.ts',
  `// Generado por scripts/foods.mjs. No editar a mano.\nimport type { Food } from '../lib/types'\n\nexport const FOODS: Food[] = [\n${foods.map((f) => '  ' + JSON.stringify(f)).join(',\n')},\n]\n`,
)
console.log(`${foods.length} filas (${foods.filter((f) => f.tipo === 'plato').length} platos)`)
