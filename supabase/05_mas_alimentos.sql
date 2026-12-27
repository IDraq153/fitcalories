-- =====================================================================
-- 05 · Más alimentos, bebidas, cremas y salsas (80 filas, ids 184..263)
-- Ejecutar DESPUÉS de 01, 02 y 03, en el SQL Editor de Supabase, y ANTES
-- de publicar la app que ya trae estas filas.
--
-- Todo es por 100 g (bebidas: por 100 ml). Salta las filas cuyo nombre y
-- estado ya existan, así que se puede ejecutar más de una vez.
-- No incluye emoliente, limonada ni refresco de maracuyá "con azúcar":
-- ya están como vaso de 250 ml (ids 167, 155 y 152).
-- =====================================================================

begin;

insert into public.alimentos
  (id, tipo, nombre, estado, porcion_g, kcal_100g, kcal_porcion, proteina_g, carbohidratos_g, grasa_g, base, fuente)
overriding system value
select v.*
from (
  values
    (184, 'alimento', 'Olluco', 'sancochado', 100, 50, 50, 1.0, 11.5, 0.1, '100g', 'EST'),
    (185, 'alimento', 'Chuño negro', 'seco', 100, 333, 333, 1.9, 79.0, 0.2, '100g', 'EST'),
    (186, 'alimento', 'Chuño', 'remojado y cocido', 100, 90, 90, 0.5, 21.5, 0.1, '100g', 'EST'),
    (187, 'alimento', 'Mote de maíz', 'sancochado', 100, 110, 110, 2.5, 24.0, 1.0, '100g', 'EST'),
    (188, 'alimento', 'Choclo (mazorca)', 'sancochado', 100, 115, 115, 3.5, 25.0, 1.0, '100g', 'EST'),
    (189, 'alimento', 'Plátano maduro', 'frito', 100, 236, 236, 1.5, 40.0, 8.0, '100g', 'USDA'),
    (190, 'alimento', 'Chifle (plátano verde)', 'frito', 100, 531, 531, 2.3, 63.8, 29.6, '100g', 'USDA'),
    (191, 'alimento', 'Yuca', 'frita', 100, 300, 300, 1.3, 45.0, 13.0, '100g', 'EST'),
    (192, 'alimento', 'Camote', 'frito', 100, 250, 250, 2.0, 34.0, 12.0, '100g', 'EST'),
    (193, 'alimento', 'Pan árabe (pita)', 'listo', 100, 275, 275, 9.1, 55.7, 1.2, '100g', 'USDA'),
    (194, 'alimento', 'Tortilla de trigo', 'lista', 100, 304, 304, 8.1, 49.4, 8.0, '100g', 'USDA'),
    (195, 'alimento', 'Keke o bizcocho', 'listo', 100, 380, 380, 5.5, 52.0, 17.0, '100g', 'EST'),
    (196, 'alimento', 'Galleta dulce (vainilla o rellena)', 'lista', 100, 470, 470, 5.0, 70.0, 19.0, '100g', 'EST'),
    (197, 'alimento', 'Pollo broaster (presa con piel)', 'frito', 100, 260, 260, 24.8, 9.0, 13.2, '100g', 'USDA'),
    (198, 'alimento', 'Chicharrón de cerdo', 'frito', 100, 500, 500, 25.0, 0.0, 45.0, '100g', 'EST'),
    (199, 'alimento', 'Jamón de cerdo (tajadas)', 'listo', 100, 163, 163, 16.6, 3.8, 8.6, '100g', 'USDA'),
    (200, 'alimento', 'Hot dog (salchicha)', 'listo', 100, 290, 290, 11.0, 3.0, 26.0, '100g', 'EST'),
    (201, 'alimento', 'Pulpo', 'cocido', 100, 164, 164, 29.8, 4.4, 2.1, '100g', 'USDA'),
    (202, 'alimento', 'Choros (mejillones)', 'cocidos', 100, 172, 172, 23.8, 7.4, 4.5, '100g', 'USDA'),
    (203, 'alimento', 'Conchas de abanico', 'crudas', 100, 69, 69, 12.1, 3.2, 0.5, '100g', 'USDA'),
    (204, 'alimento', 'Pechuga de pavo', 'asada', 100, 147, 147, 30.1, 0.0, 2.1, '100g', 'USDA'),
    (205, 'alimento', 'Huevo de codorniz', 'crudo', 100, 158, 158, 13.1, 0.4, 11.1, '100g', 'USDA'),
    (206, 'alimento', 'Tofu', 'crudo', 100, 76, 76, 8.0, 1.9, 4.8, '100g', 'USDA'),
    (207, 'alimento', 'Queso edam o andino', 'listo', 100, 357, 357, 25.0, 1.4, 27.8, '100g', 'USDA'),
    (208, 'alimento', 'Queso crema', 'listo', 100, 350, 350, 6.2, 5.5, 34.0, '100g', 'USDA'),
    (209, 'alimento', 'Crema de leche', 'líquida', 100, 340, 340, 2.8, 2.7, 36.0, '100g', 'USDA'),
    (210, 'alimento', 'Leche condensada', 'lista', 100, 321, 321, 7.9, 54.4, 8.7, '100g', 'USDA'),
    (211, 'alimento', 'Helado de crema', 'listo', 100, 207, 207, 3.5, 23.6, 11.0, '100g', 'USDA'),
    (212, 'alimento', 'Crema chantilly', 'batida', 100, 257, 257, 3.2, 12.5, 22.2, '100g', 'USDA'),
    (213, 'alimento', 'Lúcuma', 'cruda', 100, 99, 99, 1.5, 25.0, 0.5, '100g', 'EST'),
    (214, 'alimento', 'Granadilla (pulpa)', 'cruda', 100, 80, 80, 2.0, 17.0, 0.5, '100g', 'EST'),
    (215, 'alimento', 'Tuna (fruta)', 'cruda', 100, 41, 41, 0.7, 9.6, 0.5, '100g', 'USDA'),
    (216, 'alimento', 'Guanábana', 'cruda', 100, 66, 66, 1.0, 16.8, 0.3, '100g', 'USDA'),
    (217, 'alimento', 'Pitahaya', 'cruda', 100, 50, 50, 1.0, 11.0, 0.4, '100g', 'EST'),
    (218, 'alimento', 'Coco (pulpa)', 'crudo', 100, 354, 354, 3.3, 15.2, 33.5, '100g', 'USDA'),
    (219, 'alimento', 'Pasas', 'secas', 100, 299, 299, 3.1, 79.2, 0.5, '100g', 'USDA'),
    (220, 'alimento', 'Almendras', 'crudas', 100, 579, 579, 21.2, 21.6, 49.9, '100g', 'USDA'),
    (221, 'alimento', 'Pecanas', 'crudas', 100, 691, 691, 9.2, 13.9, 72.0, '100g', 'USDA'),
    (222, 'alimento', 'Aceituna de botija', 'lista', 100, 250, 250, 1.5, 6.0, 25.0, '100g', 'EST'),
    (223, 'alimento', 'Mantequilla de maní', 'lista', 100, 588, 588, 25.0, 20.0, 50.0, '100g', 'USDA'),
    (224, 'alimento', 'Crema de avellanas con cacao', 'lista', 100, 539, 539, 6.3, 57.5, 30.9, '100g', 'USDA'),
    (225, 'alimento', 'Inca Kola', 'líquida', 100, 40, 40, 0.0, 10.0, 0.0, '100g', 'EST'),
    (226, 'alimento', 'Gaseosa sin azúcar', 'líquida', 100, 1, 1, 0.0, 0.0, 0.0, '100g', 'USDA'),
    (227, 'alimento', 'Jugo de papaya con azúcar', 'líquida', 100, 45, 45, 0.4, 11.0, 0.1, '100g', 'EST'),
    (228, 'alimento', 'Jugo de fresa con leche', 'líquida', 100, 70, 70, 2.0, 12.0, 1.5, '100g', 'EST'),
    (229, 'alimento', 'Batido de plátano con leche', 'líquida', 100, 80, 80, 2.8, 14.0, 1.6, '100g', 'EST'),
    (230, 'alimento', 'Café pasado sin azúcar', 'líquida', 100, 1, 1, 0.1, 0.0, 0.0, '100g', 'USDA'),
    (231, 'alimento', 'Café con leche y azúcar', 'líquida', 100, 50, 50, 1.8, 7.0, 1.6, '100g', 'EST'),
    (232, 'alimento', 'Té o infusión sin azúcar', 'líquida', 100, 1, 1, 0.0, 0.3, 0.0, '100g', 'USDA'),
    (233, 'alimento', 'Chocolate caliente con leche', 'líquida', 100, 77, 77, 3.5, 10.7, 2.3, '100g', 'USDA'),
    (234, 'alimento', 'Leche chocolatada', 'líquida', 100, 80, 80, 3.2, 10.2, 2.0, '100g', 'USDA'),
    (235, 'alimento', 'Yogur bebible con azúcar', 'líquido', 100, 85, 85, 2.8, 14.0, 2.0, '100g', 'EST'),
    (236, 'alimento', 'Avena bebible', 'líquida', 100, 70, 70, 1.5, 13.0, 1.2, '100g', 'EST'),
    (237, 'alimento', 'Agua de coco', 'líquida', 100, 19, 19, 0.7, 3.7, 0.2, '100g', 'USDA'),
    (238, 'alimento', 'Leche de almendras sin azúcar', 'líquida', 100, 15, 15, 0.6, 0.6, 1.1, '100g', 'USDA'),
    (239, 'alimento', 'Bebida rehidratante', 'líquida', 100, 26, 26, 0.0, 6.4, 0.0, '100g', 'USDA'),
    (240, 'alimento', 'Bebida energizante', 'líquida', 100, 45, 45, 0.0, 11.0, 0.0, '100g', 'USDA'),
    (241, 'alimento', 'Vino tinto', 'líquido', 100, 85, 85, 0.1, 2.6, 0.0, '100g', 'USDA'),
    (242, 'alimento', 'Pisco', 'líquido', 100, 240, 240, 0.0, 0.0, 0.0, '100g', 'EST'),
    (243, 'alimento', 'Pisco sour', 'líquido', 100, 140, 140, 1.5, 12.0, 0.0, '100g', 'EST'),
    (244, 'alimento', 'Chilcano', 'líquido', 100, 70, 70, 0.0, 6.0, 0.0, '100g', 'EST'),
    (245, 'alimento', 'Crema huancaína', 'salsa', 100, 250, 250, 5.0, 8.0, 22.0, '100g', 'EST'),
    (246, 'alimento', 'Ocopa', 'salsa', 100, 260, 260, 6.0, 9.0, 22.0, '100g', 'EST'),
    (247, 'alimento', 'Crema de rocoto', 'salsa', 100, 250, 250, 2.0, 5.0, 25.0, '100g', 'EST'),
    (248, 'alimento', 'Crema de ají amarillo (pollería)', 'salsa', 100, 220, 220, 2.0, 6.0, 21.0, '100g', 'EST'),
    (249, 'alimento', 'Ají de huacatay', 'salsa', 100, 230, 230, 3.0, 6.0, 22.0, '100g', 'EST'),
    (250, 'alimento', 'Crema de ajo (pollería)', 'salsa', 100, 500, 500, 1.0, 4.0, 52.0, '100g', 'EST'),
    (251, 'alimento', 'Salsa golf', 'salsa', 100, 450, 450, 0.8, 10.0, 45.0, '100g', 'EST'),
    (252, 'alimento', 'Salsa tártara', 'salsa', 100, 300, 300, 1.0, 7.0, 30.0, '100g', 'EST'),
    (253, 'alimento', 'Mayonesa light', 'salsa', 100, 300, 300, 0.5, 8.0, 30.0, '100g', 'EST'),
    (254, 'alimento', 'Mostaza', 'salsa', 100, 60, 60, 3.7, 5.8, 3.3, '100g', 'USDA'),
    (255, 'alimento', 'Sillao (salsa de soya)', 'salsa', 100, 53, 53, 8.1, 4.9, 0.6, '100g', 'USDA'),
    (256, 'alimento', 'Salsa de ostión', 'salsa', 100, 51, 51, 1.4, 11.0, 0.3, '100g', 'USDA'),
    (257, 'alimento', 'Salsa BBQ', 'salsa', 100, 172, 172, 0.8, 40.8, 0.6, '100g', 'USDA'),
    (258, 'alimento', 'Salsa picante (tipo tabasco)', 'salsa', 100, 12, 12, 0.5, 1.8, 0.4, '100g', 'USDA'),
    (259, 'alimento', 'Salsa de tomate para pasta', 'salsa', 100, 50, 50, 1.4, 8.0, 1.5, '100g', 'USDA'),
    (260, 'alimento', 'Salsa criolla', 'salsa', 100, 30, 30, 0.8, 6.5, 0.2, '100g', 'EST'),
    (261, 'alimento', 'Chimichurri', 'salsa', 100, 500, 500, 1.0, 3.0, 55.0, '100g', 'EST'),
    (262, 'alimento', 'Guacamole', 'salsa', 100, 160, 160, 2.0, 8.0, 14.0, '100g', 'EST'),
    (263, 'alimento', 'Aliño de aceite y vinagre', 'salsa', 100, 440, 440, 0.0, 1.0, 48.0, '100g', 'EST')
) as v(id, tipo, nombre, estado, porcion_g, kcal_100g, kcal_porcion, proteina_g, carbohidratos_g, grasa_g, base, fuente)
where not exists (
  select 1 from public.alimentos a
  where lower(a.nombre) = lower(v.nombre)
    and lower(coalesce(a.estado, '')) = lower(v.estado)
)
on conflict (id) do nothing;

-- La secuencia continúa después del último id usado.
select setval(
  pg_get_serial_sequence('public.alimentos', 'id'),
  (select max(id) from public.alimentos)
);

commit;

-- Comprobación: debe decir 80.
select count(*) as filas_nuevas from public.alimentos where id between 184 and 263;
