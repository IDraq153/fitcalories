-- =====================================================================
-- 03 · Bebidas peruanas (32 filas, ids 152..183)
-- Ejecutar DESPUÉS de 01_esquema.sql y 02_alimentos.sql, en el SQL Editor
-- de Supabase, y ANTES de publicar la app que ya trae estas bebidas.
--
-- Cada fila es un vaso de 250 ml (1 ml = 1 g). Valores estimados (EST) por vaso.
-- Azúcar por vaso: "con azúcar" 20 g, "poco azúcar" 10 g, "con stevia" 0 g.
-- "Chicha morada" con azúcar ya es la fila 151.
--
-- Se puede ejecutar varias veces. Ojo: vuelve a dejar las filas 152..183
-- con los valores de este archivo.
-- =====================================================================

begin;

insert into public.alimentos
  (id, tipo, nombre, estado, porcion_g, kcal_100g, kcal_porcion, proteina_g, carbohidratos_g, grasa_g, base, fuente)
overriding system value
values
  (152, 'plato', 'Refresco de maracuyá (con azúcar)', '1 vaso (250 ml)', 250, 43, 107, 0.7, 27.0, 0.2, 'porcion', 'EST'),
  (153, 'plato', 'Refresco de maracuyá (poco azúcar)', '1 vaso (250 ml)', 250, 27, 68, 0.7, 17.0, 0.2, 'porcion', 'EST'),
  (154, 'plato', 'Refresco de maracuyá (con stevia)', '1 vaso (250 ml)', 250, 12, 29, 0.7, 7.0, 0.2, 'porcion', 'EST'),
  (155, 'plato', 'Limonada (con azúcar)', '1 vaso (250 ml)', 250, 34, 84, 0.1, 22.4, 0.1, 'porcion', 'EST'),
  (156, 'plato', 'Limonada (poco azúcar)', '1 vaso (250 ml)', 250, 18, 46, 0.1, 12.4, 0.1, 'porcion', 'EST'),
  (157, 'plato', 'Limonada (con stevia)', '1 vaso (250 ml)', 250, 3, 7, 0.1, 2.4, 0.1, 'porcion', 'EST'),
  (158, 'plato', 'Refresco de cebada (con azúcar)', '1 vaso (250 ml)', 250, 36, 91, 0.3, 24.0, 0.0, 'porcion', 'EST'),
  (159, 'plato', 'Refresco de cebada (poco azúcar)', '1 vaso (250 ml)', 250, 21, 53, 0.3, 14.0, 0.0, 'porcion', 'EST'),
  (160, 'plato', 'Refresco de cebada (con stevia)', '1 vaso (250 ml)', 250, 6, 14, 0.3, 4.0, 0.0, 'porcion', 'EST'),
  (161, 'plato', 'Refresco de piña (con azúcar)', '1 vaso (250 ml)', 250, 39, 97, 0.2, 25.9, 0.1, 'porcion', 'EST'),
  (162, 'plato', 'Refresco de piña (poco azúcar)', '1 vaso (250 ml)', 250, 24, 59, 0.2, 15.9, 0.1, 'porcion', 'EST'),
  (163, 'plato', 'Refresco de piña (con stevia)', '1 vaso (250 ml)', 250, 8, 20, 0.2, 5.9, 0.1, 'porcion', 'EST'),
  (164, 'plato', 'Refresco de manzana (con azúcar)', '1 vaso (250 ml)', 250, 43, 107, 0.2, 28.8, 0.1, 'porcion', 'EST'),
  (165, 'plato', 'Refresco de manzana (poco azúcar)', '1 vaso (250 ml)', 250, 28, 69, 0.2, 18.8, 0.1, 'porcion', 'EST'),
  (166, 'plato', 'Refresco de manzana (con stevia)', '1 vaso (250 ml)', 250, 12, 30, 0.2, 8.8, 0.1, 'porcion', 'EST'),
  (167, 'plato', 'Emoliente (con azúcar)', '1 vaso (250 ml)', 250, 42, 105, 0.7, 25.5, 0.9, 'porcion', 'EST'),
  (168, 'plato', 'Emoliente (poco azúcar)', '1 vaso (250 ml)', 250, 26, 66, 0.7, 15.5, 0.9, 'porcion', 'EST'),
  (169, 'plato', 'Emoliente (con stevia)', '1 vaso (250 ml)', 250, 11, 27, 0.7, 5.5, 0.9, 'porcion', 'EST'),
  (170, 'plato', 'Chicha morada (poco azúcar)', '1 vaso (250 ml)', 250, 32, 79, 0.0, 20.0, 0.0, 'porcion', 'EST'),
  (171, 'plato', 'Chicha morada (con stevia)', '1 vaso (250 ml)', 250, 16, 40, 0.0, 10.0, 0.0, 'porcion', 'EST'),
  (172, 'plato', 'Ponche de habas con leche (con azúcar)', '1 vaso (250 ml)', 250, 90, 226, 8.9, 37.6, 4.9, 'porcion', 'EST'),
  (173, 'plato', 'Ponche de habas con leche (poco azúcar)', '1 vaso (250 ml)', 250, 75, 187, 8.9, 27.6, 4.9, 'porcion', 'EST'),
  (174, 'plato', 'Ponche de habas con leche (con stevia)', '1 vaso (250 ml)', 250, 59, 148, 8.9, 17.6, 4.9, 'porcion', 'EST'),
  (175, 'plato', 'Bebida de quinua con manzana (con azúcar)', '1 vaso (250 ml)', 250, 60, 150, 2.2, 35.8, 0.9, 'porcion', 'EST'),
  (176, 'plato', 'Bebida de quinua con manzana (poco azúcar)', '1 vaso (250 ml)', 250, 44, 111, 2.2, 25.8, 0.9, 'porcion', 'EST'),
  (177, 'plato', 'Bebida de quinua con manzana (con stevia)', '1 vaso (250 ml)', 250, 29, 73, 2.2, 15.8, 0.9, 'porcion', 'EST'),
  (178, 'plato', 'Quaker de avena con manzana (con azúcar)', '1 vaso (250 ml)', 250, 59, 147, 2.1, 36.7, 0.6, 'porcion', 'EST'),
  (179, 'plato', 'Quaker de avena con manzana (poco azúcar)', '1 vaso (250 ml)', 250, 44, 109, 2.1, 26.7, 0.6, 'porcion', 'EST'),
  (180, 'plato', 'Quaker de avena con manzana (con stevia)', '1 vaso (250 ml)', 250, 28, 70, 2.1, 16.7, 0.6, 'porcion', 'EST'),
  (181, 'plato', 'Quaker de avena con leche (con azúcar)', '1 vaso (250 ml)', 250, 83, 208, 6.1, 36.8, 5.2, 'porcion', 'EST'),
  (182, 'plato', 'Quaker de avena con leche (poco azúcar)', '1 vaso (250 ml)', 250, 68, 169, 6.1, 26.8, 5.2, 'porcion', 'EST'),
  (183, 'plato', 'Quaker de avena con leche (con stevia)', '1 vaso (250 ml)', 250, 52, 130, 6.1, 16.8, 5.2, 'porcion', 'EST')
on conflict (id) do update set
  tipo = excluded.tipo,
  nombre = excluded.nombre,
  estado = excluded.estado,
  porcion_g = excluded.porcion_g,
  kcal_100g = excluded.kcal_100g,
  kcal_porcion = excluded.kcal_porcion,
  proteina_g = excluded.proteina_g,
  carbohidratos_g = excluded.carbohidratos_g,
  grasa_g = excluded.grasa_g,
  base = excluded.base,
  fuente = excluded.fuente;

-- La secuencia continúa después del último id usado.
select setval(
  pg_get_serial_sequence('public.alimentos', 'id'),
  (select max(id) from public.alimentos)
);

commit;
