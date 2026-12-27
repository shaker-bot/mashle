CREATE TABLE "krillion_judge_cache" (
	"clue_id" text NOT NULL,
	"answer_key" text NOT NULL,
	"fits" boolean NOT NULL,
	"canonical" text NOT NULL,
	"tier" integer NOT NULL,
	"points" integer NOT NULL,
	"raw" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "krillion_judge_cache_pkey" PRIMARY KEY("clue_id","answer_key")
);
--> statement-breakpoint
ALTER TABLE "krillion_judge_cache" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "krillion_judge_log" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"clue_id" text NOT NULL,
	"raw" text NOT NULL,
	"answer_key" text NOT NULL,
	"fits" boolean,
	"canonical" text,
	"tier" integer,
	"fallback" boolean DEFAULT false NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "krillion_judge_log" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "krillion_judge_log_clue_at" ON "krillion_judge_log" USING btree ("clue_id","at");