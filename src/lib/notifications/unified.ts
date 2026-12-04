import "server-only";

import { randomUUID } from "node:crypto";
import { Pool } from "pg";

import { getEnv } from "@/lib/env";

import type { NotifyInput } from "./types";

let pool: Pool | undefined;

function unifiedPool(url: string): Pool {
  if (!pool) pool = new Pool({ connectionString: url, max: 2, connectionTimeoutMillis: 5000 });
  return pool;
}

/**
 * Mirror a Flash notification into the shared ops feed.
 *
 * The unified admin at admin.scalmint.com reads `scalmart.notifications` and
 * highlights rows tagged `app_id = 'flash'`. This is an operator copy only;
 * the customer's own inbox stays in the Flash database. A missing or broken
 * ops connection never breaks the customer notification path.
 */
export async function mirrorToUnifiedAdmin(input: NotifyInput): Promise<boolean> {
  const env = getEnv();
  if (!env.unifiedDatabaseUrl || !env.unifiedNotificationUserId) return false;

  try {
    await unifiedPool(env.unifiedDatabaseUrl).query(
      `insert into scalmart.notifications
        (id, user_id, kind, title, body, speak_text, priority, ref_type, ref_id, app_id)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'flash')`,
      [
        randomUUID(),
        env.unifiedNotificationUserId,
        input.kind.slice(0, 60),
        input.title.slice(0, 300),
        input.body.slice(0, 2000),
        input.speakText?.slice(0, 500) ?? null,
        input.priority === "high" ? "high" : "normal",
        input.refType?.slice(0, 40) ?? null,
        input.refId?.slice(0, 100) ?? null,
      ],
    );
    return true;
  } catch (error) {
    console.error("[notifications] unified admin mirror failed", error);
    return false;
  }
}
