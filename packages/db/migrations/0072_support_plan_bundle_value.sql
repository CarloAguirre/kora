-- Bolsa de soporte: se vende como "N HH por un total" (ej. 192 HH por 154 UF).
-- Hasta ahora solo se guardaba el valor hora con 2 decimales, y la bolsa se
-- facturaba como HH × valor hora: 154 / 192 = 0,8021 no cabe, y no había forma
-- de que el total diera exacto. bundle_value_uf guarda el total y es lo que se
-- factura; plan_value_uf queda derivado. Las bolsas existentes conservan el
-- monto que ya se les calculaba (HH × valor hora).
ALTER TABLE "support_plans" ADD COLUMN IF NOT EXISTS "bundle_value_uf" numeric(12,2);
--> statement-breakpoint
UPDATE "support_plans"
  SET "bundle_value_uf" = round("contracted_hours" * "plan_value_uf", 2)
  WHERE "plan_type" = 'bundle' AND "bundle_value_uf" IS NULL;
