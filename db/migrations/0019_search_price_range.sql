-- Las preferencias guardadas quedan sin límites de precio: los importes anteriores no se convierten (design.md)
ALTER TABLE "search_preferences" DROP CONSTRAINT "search_preferences_reference_range";--> statement-breakpoint
ALTER TABLE "search_preferences" DROP CONSTRAINT "search_preferences_amounts_non_negative";--> statement-breakpoint
ALTER TABLE "search_preferences" DROP COLUMN "max_to_pay_cents";--> statement-breakpoint
ALTER TABLE "search_preferences" DROP COLUMN "min_to_receive_cents";--> statement-breakpoint
ALTER TABLE "search_preferences" DROP COLUMN "value_reference_pct";--> statement-breakpoint
ALTER TABLE "search_preferences" ADD COLUMN "min_price_cents" bigint;--> statement-breakpoint
ALTER TABLE "search_preferences" ADD COLUMN "max_price_cents" bigint;--> statement-breakpoint
ALTER TABLE "search_preferences" ADD CONSTRAINT "search_preferences_price_range" CHECK ("search_preferences"."min_price_cents" >= 0 AND "search_preferences"."max_price_cents" >= 0
          AND "search_preferences"."min_price_cents" <= "search_preferences"."max_price_cents");