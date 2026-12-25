ALTER TABLE "search_preferences" DROP CONSTRAINT "search_preferences_has_zone";--> statement-breakpoint
ALTER TABLE "homes" ADD COLUMN "province_code" text;--> statement-breakpoint
ALTER TABLE "search_preferences" ADD COLUMN "provinces" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
CREATE INDEX "homes_province_published_idx" ON "homes" USING btree ("province_code") WHERE "homes"."status" = 'published';--> statement-breakpoint
ALTER TABLE "search_preferences" ADD CONSTRAINT "search_preferences_has_zone" CHECK ("search_preferences"."center" IS NOT NULL OR cardinality("search_preferences"."municipalities") > 0
          OR cardinality("search_preferences"."provinces") > 0);--> statement-breakpoint
-- La dirección está cifrada: a las viviendas anteriores se les pone la provincia por su municipio (design.md)
UPDATE "homes" SET "province_code" = known.code
FROM (VALUES
  ('04', ARRAY['almeria', 'roquetas de mar', 'el ejido', 'nijar', 'vera', 'mojacar']),
  ('11', ARRAY['cadiz', 'jerez de la frontera', 'algeciras', 'san fernando', 'el puerto de santa maria', 'chiclana de la frontera', 'tarifa']),
  ('14', ARRAY['cordoba', 'lucena', 'puente genil', 'montilla', 'priego de cordoba']),
  ('18', ARRAY['granada', 'motril', 'almunecar', 'armilla', 'maracena', 'baza']),
  ('21', ARRAY['huelva', 'lepe', 'almonte', 'isla cristina', 'ayamonte', 'punta umbria']),
  ('23', ARRAY['jaen', 'linares', 'andujar', 'ubeda', 'baeza']),
  ('29', ARRAY['malaga', 'marbella', 'mijas', 'fuengirola', 'benalmadena', 'torremolinos', 'estepona', 'velez-malaga', 'nerja', 'ronda']),
  ('41', ARRAY['sevilla', 'dos hermanas', 'alcala de guadaira', 'utrera', 'mairena del aljarafe', 'ecija', 'tomares']),
  ('22', ARRAY['huesca', 'monzon', 'barbastro', 'jaca']),
  ('44', ARRAY['teruel', 'alcaniz', 'andorra']),
  ('50', ARRAY['zaragoza', 'calatayud', 'utebo', 'ejea de los caballeros']),
  ('33', ARRAY['oviedo', 'gijon', 'aviles', 'siero', 'langreo', 'llanes']),
  ('07', ARRAY['palma', 'calvia', 'eivissa', 'manacor', 'inca', 'mao', 'ciutadella de menorca']),
  ('35', ARRAY['las palmas de gran canaria', 'telde', 'san bartolome de tirajana', 'arrecife', 'puerto del rosario']),
  ('38', ARRAY['santa cruz de tenerife', 'san cristobal de la laguna', 'arona', 'adeje', 'puerto de la cruz']),
  ('39', ARRAY['santander', 'torrelavega', 'castro-urdiales', 'camargo', 'laredo']),
  ('05', ARRAY['avila', 'arevalo', 'arenas de san pedro']),
  ('09', ARRAY['burgos', 'miranda de ebro', 'aranda de duero']),
  ('24', ARRAY['leon', 'ponferrada', 'san andres del rabanedo', 'astorga']),
  ('34', ARRAY['palencia', 'aguilar de campoo', 'guardo']),
  ('37', ARRAY['salamanca', 'bejar', 'ciudad rodrigo', 'santa marta de tormes']),
  ('40', ARRAY['segovia', 'cuellar', 'el espinar']),
  ('42', ARRAY['soria', 'almazan', 'el burgo de osma']),
  ('47', ARRAY['valladolid', 'laguna de duero', 'medina del campo', 'arroyo de la encomienda']),
  ('49', ARRAY['zamora', 'benavente', 'toro']),
  ('02', ARRAY['albacete', 'hellin', 'villarrobledo', 'almansa']),
  ('13', ARRAY['ciudad real', 'puertollano', 'tomelloso', 'alcazar de san juan', 'valdepenas']),
  ('16', ARRAY['cuenca', 'tarancon', 'san clemente']),
  ('19', ARRAY['guadalajara', 'azuqueca de henares', 'alovera', 'siguenza']),
  ('45', ARRAY['toledo', 'talavera de la reina', 'illescas', 'sesena']),
  ('08', ARRAY['barcelona', 'l''hospitalet de llobregat', 'badalona', 'terrassa', 'sabadell', 'mataro', 'sant cugat del valles', 'castelldefels', 'sitges']),
  ('17', ARRAY['girona', 'figueres', 'blanes', 'lloret de mar', 'roses', 'olot']),
  ('25', ARRAY['lleida', 'balaguer', 'tarrega', 'la seu d''urgell']),
  ('43', ARRAY['tarragona', 'reus', 'salou', 'cambrils', 'el vendrell', 'tortosa']),
  ('03', ARRAY['alicante', 'elche', 'torrevieja', 'orihuela', 'benidorm', 'alcoy', 'denia', 'xabia']),
  ('12', ARRAY['castellon de la plana', 'vila-real', 'burriana', 'benicassim', 'peniscola', 'vinaros']),
  ('46', ARRAY['valencia', 'torrent', 'gandia', 'paterna', 'sagunto', 'alzira', 'cullera', 'xativa']),
  ('06', ARRAY['badajoz', 'merida', 'don benito', 'almendralejo', 'zafra']),
  ('10', ARRAY['caceres', 'plasencia', 'navalmoral de la mata', 'trujillo']),
  ('15', ARRAY['a coruna', 'santiago de compostela', 'ferrol', 'oleiros', 'arteixo']),
  ('27', ARRAY['lugo', 'monforte de lemos', 'viveiro', 'ribadeo']),
  ('32', ARRAY['ourense', 'verin', 'o barco de valdeorras']),
  ('36', ARRAY['pontevedra', 'vigo', 'vilagarcia de arousa', 'sanxenxo', 'cangas']),
  ('28', ARRAY['madrid', 'mostoles', 'alcala de henares', 'fuenlabrada', 'leganes', 'getafe', 'alcorcon', 'torrejon de ardoz', 'alcobendas', 'san sebastian de los reyes', 'las rozas de madrid', 'pozuelo de alarcon', 'rivas-vaciamadrid', 'majadahonda']),
  ('30', ARRAY['murcia', 'cartagena', 'lorca', 'molina de segura', 'san javier', 'aguilas']),
  ('31', ARRAY['pamplona', 'tudela', 'baranain', 'estella']),
  ('01', ARRAY['vitoria-gasteiz', 'llodio', 'amurrio']),
  ('20', ARRAY['donostia-san sebastian', 'irun', 'errenteria', 'zarautz', 'eibar']),
  ('48', ARRAY['bilbao', 'barakaldo', 'getxo', 'portugalete', 'durango']),
  ('26', ARRAY['logrono', 'calahorra', 'haro', 'arnedo']),
  ('51', ARRAY['ceuta']),
  ('52', ARRAY['melilla'])
) AS known(code, municipalities)
WHERE "homes"."municipality_normalized" = ANY(known.municipalities);
