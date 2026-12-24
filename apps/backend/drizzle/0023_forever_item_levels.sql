CREATE TABLE "forever_item_levels" (
	"item_id" integer PRIMARY KEY NOT NULL,
	"level" integer NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
