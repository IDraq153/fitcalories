-- =====================================================================
-- 06 · Platos, desayunos, comida rápida y bebidas, ronda 2 (70 filas, ids 264..333)
-- Ejecutar DESPUÉS de 01, 02, 03 y 05, en el SQL Editor de Supabase, y ANTES
-- de publicar la app que ya trae estas filas.
--
-- Platos: valores por porción. Bebidas: por 100 ml. Fuente MARCA: valores
-- publicados por la cadena (KFC de EE. UU.; el peso de cada presa es estimado).
-- Salta las filas cuyo nombre y estado ya existan: se puede repetir.
-- =====================================================================

begin;

insert into public.alimentos
  (id, tipo, nombre, estado, porcion_g, kcal_100g, kcal_porcion, proteina_g, carbohidratos_g, grasa_g, base, fuente)
overriding system value
select v.*
from (
  values
    (264, 'plato', 'Pollo al maní con arroz', '1 plato', 450, 167, 750, 35, 80, 32, 'porcion', 'EST'),
    (265, 'plato', 'Pollo al maní (solo el guiso)', '1 porción', 250, 180, 450, 30, 15, 30, 'porcion', 'EST'),
    (266, 'plato', 'Bistec a lo pobre', '1 plato', 600, 200, 1200, 55, 100, 62, 'porcion', 'EST'),
    (267, 'plato', 'Milanesa de pollo con arroz y papas fritas', '1 plato', 500, 190, 950, 45, 100, 40, 'porcion', 'EST'),
    (268, 'plato', 'Tallarín rojo con pollo', '1 plato', 450, 156, 700, 35, 90, 22, 'porcion', 'EST'),
    (269, 'plato', 'Tallarín saltado de pollo', '1 plato', 450, 167, 750, 35, 85, 28, 'porcion', 'EST'),
    (270, 'plato', 'Arroz con mariscos', '1 plato', 450, 156, 700, 30, 90, 22, 'porcion', 'EST'),
    (271, 'plato', 'Chupe de camarones', '1 plato hondo', 600, 100, 600, 30, 50, 30, 'porcion', 'EST'),
    (272, 'plato', 'Parihuela', '1 plato hondo', 600, 75, 450, 45, 20, 20, 'porcion', 'EST'),
    (273, 'plato', 'Aguadito de pollo', '1 plato hondo', 600, 75, 450, 30, 50, 14, 'porcion', 'EST'),
    (274, 'plato', 'Sopa de quinua', '1 plato hondo', 500, 60, 300, 15, 40, 9, 'porcion', 'EST'),
    (275, 'plato', 'Menestrón', '1 plato hondo', 600, 75, 450, 20, 55, 16, 'porcion', 'EST'),
    (276, 'plato', 'Sopa wantán', '1 plato hondo', 600, 58, 350, 22, 35, 13, 'porcion', 'EST'),
    (277, 'plato', 'Tiradito de pescado', '1 plato', 250, 88, 220, 30, 15, 4, 'porcion', 'EST'),
    (278, 'plato', 'Leche de tigre', '1 vaso', 250, 60, 150, 15, 10, 5, 'porcion', 'EST'),
    (279, 'plato', 'Chicharrón de pescado', '1 porción', 300, 217, 650, 40, 40, 36, 'porcion', 'EST'),
    (280, 'plato', 'Chicharrón de pollo', '1 porción', 250, 240, 600, 35, 25, 40, 'porcion', 'EST'),
    (281, 'plato', 'Papa rellena', '1 unidad', 250, 180, 450, 15, 50, 21, 'porcion', 'EST'),
    (282, 'plato', 'Juane de gallina', '1 unidad', 400, 162, 650, 30, 80, 23, 'porcion', 'EST'),
    (283, 'plato', 'Adobo de cerdo con arroz', '1 plato', 450, 167, 750, 35, 60, 40, 'porcion', 'EST'),
    (284, 'plato', 'Chanfainita', '1 plato', 400, 125, 500, 25, 60, 18, 'porcion', 'EST'),
    (285, 'plato', 'Cuy frito con papas', '1 plato', 450, 178, 800, 50, 50, 45, 'porcion', 'EST'),
    (286, 'plato', 'Pachamanca', '1 plato', 600, 167, 1000, 60, 90, 45, 'porcion', 'EST'),
    (287, 'plato', 'Seco de cordero con frejoles y arroz', '1 plato', 500, 170, 850, 45, 95, 30, 'porcion', 'EST'),
    (288, 'plato', 'Arroz chaufa de carne', '1 plato', 400, 175, 700, 28, 90, 24, 'porcion', 'EST'),
    (289, 'plato', 'Arroz chaufa especial', '1 plato', 450, 178, 800, 35, 95, 30, 'porcion', 'EST'),
    (290, 'plato', 'Aeropuerto', '1 plato', 500, 180, 900, 30, 110, 36, 'porcion', 'EST'),
    (291, 'plato', 'Pollo chijaukay con arroz', '1 plato', 450, 189, 850, 40, 90, 36, 'porcion', 'EST'),
    (292, 'plato', 'Pollo tipakay con arroz', '1 plato', 450, 189, 850, 35, 110, 30, 'porcion', 'EST'),
    (293, 'plato', 'Kam lu wantán', '1 plato', 400, 188, 750, 25, 85, 34, 'porcion', 'EST'),
    (294, 'plato', 'Wantán frito', '6 unidades', 100, 400, 400, 10, 40, 22, 'porcion', 'EST'),
    (295, 'plato', 'Tequeños', '6 unidades', 150, 333, 500, 12, 45, 30, 'porcion', 'EST'),
    (296, 'plato', 'Alitas fritas con salsa', '6 alitas', 250, 260, 650, 40, 20, 45, 'porcion', 'EST'),
    (297, 'plato', 'Empanada de carne', '1 unidad', 150, 300, 450, 15, 45, 23, 'porcion', 'EST'),
    (298, 'plato', 'Hamburguesa con queso (de cadena)', '1 unidad', 200, 260, 520, 27, 40, 28, 'porcion', 'EST'),
    (299, 'plato', 'Pizza de pepperoni', '1 tajada familiar', 110, 273, 300, 13, 33, 13, 'porcion', 'EST'),
    (300, 'plato', 'Pizza americana (jamón y queso)', '1 tajada familiar', 110, 255, 280, 13, 33, 11, 'porcion', 'EST'),
    (301, 'plato', 'Papas fritas de cadena (medianas)', '1 porción', 115, 304, 350, 4, 45, 17, 'porcion', 'EST'),
    (302, 'plato', 'KFC pechuga Original', '1 presa', 160, 244, 390, 39, 11, 21, 'porcion', 'MARCA'),
    (303, 'plato', 'KFC pierna (muslo) Original', '1 presa', 125, 224, 280, 19, 8, 19, 'porcion', 'MARCA'),
    (304, 'plato', 'KFC encuentro (drumstick) Original', '1 presa', 60, 217, 130, 12, 4, 8, 'porcion', 'MARCA'),
    (305, 'plato', 'KFC ala Original', '1 presa', 50, 260, 130, 10, 3, 8, 'porcion', 'MARCA'),
    (306, 'plato', 'KFC pechuga Extra Crispy', '1 presa', 175, 303, 530, 35, 18, 35, 'porcion', 'MARCA'),
    (307, 'plato', 'KFC sánguche de pollo', '1 unidad', 220, 295, 650, 34, 49, 35, 'porcion', 'MARCA'),
    (308, 'plato', 'Puré con gravy (de cadena)', '1 porción', 150, 87, 130, 3, 19, 5, 'porcion', 'EST'),
    (309, 'plato', 'Ensalada de col (coleslaw)', '1 porción', 100, 150, 150, 1, 15, 10, 'porcion', 'EST'),
    (310, 'plato', 'Pan con tamal', '1 sánguche', 280, 232, 650, 18, 70, 32, 'porcion', 'EST'),
    (311, 'plato', 'Pan con pollo deshilachado', '1 sánguche', 180, 211, 380, 20, 40, 15, 'porcion', 'EST'),
    (312, 'plato', 'Pan con huevo frito', '1 sánguche', 140, 236, 330, 12, 32, 16, 'porcion', 'EST'),
    (313, 'plato', 'Pan con palta', '1 sánguche', 140, 207, 290, 7, 36, 14, 'porcion', 'EST'),
    (314, 'plato', 'Pan con queso fresco', '1 sánguche', 120, 250, 300, 13, 34, 12, 'porcion', 'EST'),
    (315, 'plato', 'Pan con jamonada', '1 sánguche', 120, 242, 290, 12, 36, 10, 'porcion', 'EST'),
    (316, 'plato', 'Huevos revueltos con pan', '2 huevos y 1 pan', 170, 224, 380, 18, 32, 20, 'porcion', 'EST'),
    (317, 'plato', 'Humita salada', '1 unidad', 150, 200, 300, 6, 35, 15, 'porcion', 'EST'),
    (318, 'plato', 'Tamal verde', '1 unidad', 200, 210, 420, 12, 45, 21, 'porcion', 'EST'),
    (319, 'plato', 'Tamal de pollo', '1 unidad', 200, 210, 420, 14, 45, 20, 'porcion', 'EST'),
    (320, 'plato', 'Turrón de Doña Pepa', '1 porción', 100, 400, 400, 4, 70, 12, 'porcion', 'EST'),
    (321, 'plato', 'Churros', '2 unidades', 100, 400, 400, 5, 45, 22, 'porcion', 'EST'),
    (322, 'plato', 'Torta tres leches', '1 tajada', 120, 317, 380, 8, 50, 16, 'porcion', 'EST'),
    (323, 'alimento', 'Quinua con manzana (bebida)', 'líquida', 100, 55, 55, 1.0, 12.5, 0.3, '100g', 'EST'),
    (324, 'alimento', 'Quinua sin manzana (bebida)', 'líquida', 100, 50, 50, 1.2, 11.0, 0.4, '100g', 'EST'),
    (325, 'alimento', 'Maca con leche', 'líquida', 100, 75, 75, 3.0, 11.0, 2.0, '100g', 'EST'),
    (326, 'alimento', 'Avena con leche y azúcar (caliente)', 'líquida', 100, 85, 85, 3.0, 13.0, 2.3, '100g', 'EST'),
    (327, 'alimento', 'Jugo surtido', 'líquida', 100, 60, 60, 0.6, 14.0, 0.2, '100g', 'EST'),
    (328, 'alimento', 'Refresco de cebada', 'líquida', 100, 35, 35, 0.2, 8.5, 0.0, '100g', 'EST'),
    (329, 'alimento', 'Chicha de jora', 'líquida', 100, 40, 40, 0.3, 9.0, 0.0, '100g', 'EST'),
    (330, 'alimento', 'Néctar de fruta envasado', 'líquida', 100, 50, 50, 0.2, 12.5, 0.0, '100g', 'EST'),
    (331, 'alimento', 'Ponche de habas con leche', 'líquida', 100, 90, 90, 3.5, 14.0, 2.2, '100g', 'EST'),
    (332, 'alimento', 'Ponche de habas sin leche (con agua)', 'líquida', 100, 60, 60, 2.5, 12.0, 0.3, '100g', 'EST'),
    (333, 'alimento', 'Inca Kola sin azúcar', 'líquida', 100, 1, 1, 0.0, 0.0, 0.0, '100g', 'EST')
) as v (id, tipo, nombre, estado, porcion_g, kcal_100g, kcal_porcion, proteina_g, carbohidratos_g, grasa_g, base, fuente)
where not exists (
  select 1 from public.alimentos a
  where lower(a.nombre) = lower(v.nombre) and lower(coalesce(a.estado, '')) = lower(v.estado)
)
on conflict (id) do nothing;

-- La secuencia continúa después del último id usado.
select setval(
  pg_get_serial_sequence('public.alimentos', 'id'),
  (select max(id) from public.alimentos)
);

commit;

-- Comprobación: debe decir 70.
select count(*) as filas_nuevas from public.alimentos where id between 264 and 333;
