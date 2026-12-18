import type { Mode } from "@/lib/game";
import type { ModeUI } from "./types";
import { ui as fakedef } from "./fakedef";
import { ui as herd } from "./herd";
import { ui as hotcold } from "./hotcold";
import { ui as ladder } from "./ladder";

export const MODE_UI: Partial<Record<Mode, ModeUI>> = { hotcold, herd, ladder, fakedef };
