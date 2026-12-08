CREATE TABLE "municipal_records" (
	"collection" text,
	"id" text,
	"owner_id" text,
	"payload" jsonb NOT NULL,
	CONSTRAINT "municipal_records_pkey" PRIMARY KEY("collection","id")
);
--> statement-breakpoint
CREATE INDEX "municipal_records_owner_idx" ON "municipal_records" ("owner_id");