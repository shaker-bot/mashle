CREATE TABLE "answers" (
	"room_code" text NOT NULL,
	"round" integer NOT NULL,
	"player_id" uuid NOT NULL,
	"raw" text,
	"points" integer,
	"detail" jsonb,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "answers_pkey" PRIMARY KEY("room_code","round","player_id")
);
--> statement-breakpoint
ALTER TABLE "answers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "join_attempts" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"room_code" text NOT NULL,
	"ok" boolean NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "join_attempts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "moves" (
	"room_code" text NOT NULL,
	"round" integer NOT NULL,
	"player_id" uuid NOT NULL,
	"stage" integer NOT NULL,
	"seq" integer NOT NULL,
	"raw" text NOT NULL,
	"result" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"final" boolean DEFAULT false NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "moves_pkey" PRIMARY KEY("room_code","round","player_id","stage","seq")
);
--> statement-breakpoint
ALTER TABLE "moves" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "pack_items" (
	"mode" text NOT NULL,
	"id" text NOT NULL,
	"data" jsonb NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pack_items_pkey" PRIMARY KEY("mode","id")
);
--> statement-breakpoint
ALTER TABLE "pack_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "players" (
	"id" uuid PRIMARY KEY NOT NULL,
	"room_code" text NOT NULL,
	"name" text NOT NULL,
	"score" integer DEFAULT 0 NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "players" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "rooms" (
	"code" text PRIMARY KEY NOT NULL,
	"password_hash" text NOT NULL,
	"mode" text NOT NULL,
	"total_rounds" integer NOT NULL,
	"phase" text DEFAULT 'lobby' NOT NULL,
	"current_round" integer DEFAULT 0 NOT NULL,
	"phase_ends_at" timestamp with time zone,
	"host_id" uuid,
	"version" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"plan" jsonb,
	"stage" integer DEFAULT 0 NOT NULL,
	"round_started_at" timestamp with time zone,
	CONSTRAINT "rooms_mode_check" CHECK (mode in ('krillion', 'chainle', 'hotcold', 'herd', 'ladder', 'fakedef', 'ydrapoej')),
	CONSTRAINT "rooms_phase_check" CHECK (phase in ('lobby', 'playing', 'reveal', 'finished')),
	CONSTRAINT "rooms_total_rounds_check" CHECK (total_rounds between 6 and 10)
);
--> statement-breakpoint
ALTER TABLE "rooms" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "used_items" (
	"mode" text NOT NULL,
	"id" text NOT NULL,
	"used_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "used_items_pkey" PRIMARY KEY("mode","id")
);
--> statement-breakpoint
ALTER TABLE "used_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ydrapoej_games" (
	"room_code" text PRIMARY KEY NOT NULL,
	"settings" jsonb NOT NULL,
	"state" jsonb
);
--> statement-breakpoint
ALTER TABLE "ydrapoej_games" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "answers" ADD CONSTRAINT "answers_room_code_fkey" FOREIGN KEY ("room_code") REFERENCES "public"."rooms"("code") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "answers" ADD CONSTRAINT "answers_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "moves" ADD CONSTRAINT "moves_room_code_fkey" FOREIGN KEY ("room_code") REFERENCES "public"."rooms"("code") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "moves" ADD CONSTRAINT "moves_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_room_code_fkey" FOREIGN KEY ("room_code") REFERENCES "public"."rooms"("code") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ydrapoej_games" ADD CONSTRAINT "ydrapoej_games_room_code_fkey" FOREIGN KEY ("room_code") REFERENCES "public"."rooms"("code") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "join_attempts_room_at" ON "join_attempts" USING btree ("room_code","at");--> statement-breakpoint
CREATE UNIQUE INDEX "players_room_name" ON "players" USING btree ("room_code",lower("name"));