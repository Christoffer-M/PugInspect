CREATE TABLE "forever_characters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"region" varchar(2) NOT NULL,
	"name" varchar(100) NOT NULL,
	"surname" varchar(50),
	"ruleset" varchar(50),
	"class" varchar(50),
	"level" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "forever_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"character_id" uuid NOT NULL,
	"kind" varchar(32) NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"raw_data" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "forever_snapshots" ADD CONSTRAINT "forever_snapshots_character_id_forever_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."forever_characters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "forever_characters_region_name_unique" ON "forever_characters" USING btree ("region","name");--> statement-breakpoint
CREATE UNIQUE INDEX "forever_snapshots_character_kind_unique" ON "forever_snapshots" USING btree ("character_id","kind");