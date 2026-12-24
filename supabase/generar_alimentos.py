#!/usr/bin/env python3
"""Genera 02_alimentos.sql desde el bloque ```csv del documento de calorías.

Uso: python3 -I generar_alimentos.py <documento.md> <salida.sql>
Los números se copian tal cual del CSV (solo se validan). Los id son 1..N en el orden del CSV.
"""
import csv
import io
import re
import sys
from decimal import Decimal

COLUMNAS = ["tipo", "nombre", "estado", "porcion_g", "kcal_100g", "kcal_porcion",
            "proteina_g", "carbohidratos_g", "grasa_g", "base", "fuente"]
NUMERICAS = {"porcion_g", "kcal_100g", "kcal_porcion", "proteina_g", "carbohidratos_g", "grasa_g"}


def literal(columna, valor):
    if valor == "":
        return "null"
    if columna in NUMERICAS:
        if not Decimal(valor).is_finite() or Decimal(valor) < 0:
            sys.exit(f"Número no válido en {columna}: {valor!r}")
        return valor
    return "'" + valor.replace("'", "''") + "'"


def main(origen, salida):
    with open(origen, encoding="utf-8") as f:
        bloques = re.findall(r"^```csv\n(.*?)^```", f.read(), re.S | re.M)
    if len(bloques) != 1:
        sys.exit(f"Se esperaba un bloque csv y hay {len(bloques)}")
    lector = csv.DictReader(io.StringIO(bloques[0]))
    if lector.fieldnames != COLUMNAS:
        sys.exit(f"Columnas inesperadas: {lector.fieldnames}")
    filas = list(lector)
    alimentos = sum(f["tipo"] == "alimento" for f in filas)
    platos = sum(f["tipo"] == "plato" for f in filas)
    if (alimentos, platos, len(filas)) != (115, 36, 151):
        sys.exit(f"Conteo inesperado: {alimentos} alimentos, {platos} platos, {len(filas)} filas")

    valores = ",\n".join(
        "  (" + ", ".join([str(i)] + [literal(c, f[c]) for c in COLUMNAS]) + ")"
        for i, f in enumerate(filas, 1))
    actualizar = ",\n".join(f"  {c} = excluded.{c}" for c in COLUMNAS)

    sql = f"""-- =====================================================================
-- 02 · Datos de alimentos y platos de Lima ({alimentos} alimentos y {platos} platos)
-- Ejecutar DESPUÉS de 01_esquema.sql, en el SQL Editor de Supabase.
-- Archivo generado por generar_alimentos.py: no lo edites a mano.
--
-- En los alimentos (base '100g') proteína, carbohidratos y grasa son por 100 g.
-- En los platos (base 'porcion') son por porción.
-- Fuente: TPCA (tabla peruana del INS), USDA o EST (estimado).
--
-- Se puede ejecutar varias veces. Ojo: vuelve a dejar las filas 1..{len(filas)}
-- con los valores de este archivo.
-- =====================================================================

begin;

-- "overriding system value" permite fijar los id aunque la tabla se haya creado
-- antes con "generated always".
insert into public.alimentos
  (id, {", ".join(COLUMNAS)})
overriding system value
values
{valores}
on conflict (id) do update set
{actualizar};

-- La secuencia continúa después del último id usado.
select setval(
  pg_get_serial_sequence('public.alimentos', 'id'),
  (select max(id) from public.alimentos)
);

commit;
"""
    with open(salida, "w", encoding="utf-8", newline="\n") as f:
        f.write(sql)
    print(f"{salida}: {alimentos} alimentos, {platos} platos")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
