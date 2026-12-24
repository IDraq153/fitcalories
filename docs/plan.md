# Pestaña Plan: cómo se calcula

Todo se calcula en el teléfono con reglas fijas (sin IA, funciona sin conexión). Son **estimaciones, no consejo médico**.

## Base de datos
En modo conectado hay que ejecutar `supabase/04_plan.sql` una vez en el SQL Editor (se puede repetir). Sin eso la app sigue funcionando y Plan avisa; lo guardado queda en el teléfono y se sube después. Entre dos teléfonos gana el último cambio.

## Metas diarias
- Metabolismo basal: Mifflin-St Jeor. `10·kg + 6,25·cm − 5·edad + 5` (hombre) o `− 161` (mujer).
- Gasto sin entreno: basal × 1,2 (sentado), 1,35 (ligero), 1,5 (activo) o 1,65 (muy activo). El entreno no entra aquí, para no contarlo dos veces.
- Objetivo: definir −20 % (máximo −500 kcal), recomposición −5 %, mantener 0, volumen +10 %.
- Proteína: 2,0 g/kg (definir, recomposición), 1,8 (volumen), 1,6 (mantener).
- Grasa: 25 % de las kcal y nunca menos de 0,8 g/kg. Carbohidratos: el resto.
- Con IMC sobre 27, proteína y grasa se calculan con el peso de IMC 27.
- Días con entreno: se suma lo gastado, 80 % en carbohidratos y 20 % en grasa.
- Pisos: nunca menos que el basal ni que 1200 kcal (mujer) / 1500 (hombre). Con menos de 18 años o IMC bajo 18,5 no hay déficit. Los pisos también valen para las metas puestas a mano.
- Límites de entrada: edad 12–100, talla 120–230 cm, peso 30–300 kg, entreno 1–600 min.

## Entreno
`kcal = (MET − 1) × kg × horas`. Se resta 1 MET porque el gasto en reposo ya está en el total del día. Los MET son del Compendium 2024; para algunas combinaciones de actividad e intensidad (p. ej. elíptica suave, baile, algunas de vóley y futsal) son valores aproximados. En fuerza el margen de error es grande.

## Estado y sugerencias
Lo esperado según la hora: 0 % a las 7, 25 % a las 10, 55 % a las 14, 65 % a las 17, 95 % a las 21. "Te falta" si vas más de 20 puntos por debajo. "Te pasaste" sobre 108 % en kcal, 115 % en carbohidratos y grasa, 150 % en proteína. Las porciones salen de la tabla de alimentos de la app. Estos umbrales son decisiones de diseño, no de una guía.

## Fuentes
- [ISSN, proteína y ejercicio (2017)](https://pmc.ncbi.nlm.nih.gov/articles/PMC5477153/): 1,4–2,0 g/kg; 20–40 g por toma; antes o después del entreno. Para personas entrenadas en déficit menciona hasta 2,3–3,1 g/kg; aquí se usa 2,0.
- [Iraki et al. 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6680710/): 1,6–2,2 g/kg de proteína, grasa 0,5–1,5 g/kg, superávit de 10–20 % en principiantes e intermedios.
- Compendium of Physical Activities 2024: [ejercicio](https://pacompendium.com/conditioning-exercise), [caminar](https://pacompendium.com/walking/), [correr](https://pacompendium.com/running/), [bicicleta](https://pacompendium.com/bicycling/), [natación](https://pacompendium.com/water-activities/), [deportes](https://pacompendium.com/sports/).

La ecuación de Mifflin-St Jeor, los factores de actividad, el tope de déficit y los mínimos de 1200/1500 kcal son valores de uso común; no se contrastaron aquí con el texto de una fuente primaria. Mifflin-St Jeor se validó en adultos.
