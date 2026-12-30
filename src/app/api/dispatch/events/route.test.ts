import { beforeEach, describe, expect, it, vi } from "vitest";

import { dispatchWebhookSignature } from "@/lib/dispatch/webhook";

type BookingRow = Record<string, unknown>;
type QueryResult = { data: BookingRow | null; error: { message: string } | null };

const mocks = vi.hoisted(() => {
  const state = {
    secret: "whsec_test" as string | null,
    hasClient: true,
    markerError: null as { code?: string; message: string } | null,
    ride: { data: null, error: null } as QueryResult,
    parcel: { data: null, error: null } as QueryResult,
    updateError: null as { message: string } | null,
    markerDeletes: [] as string[],
    updates: [] as { table: string; payload: Record<string, unknown>; id: string }[],
    markers: [] as Record<string, unknown>[],
    releaseDriverPayoutForDispatch: vi.fn(),
    notifyCompletion: vi.fn(),
    notifyBookingUpdate: vi.fn(),
  };
  return state;
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({
  getEnv: () => ({ flashDispatchWebhookSecret: mocks.secret }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () =>
    mocks.hasClient ? { from: (table: string) => tableClient(table) } : null,
}));
vi.mock("@/lib/payments/service", () => ({
  releaseDriverPayoutForDispatch: mocks.releaseDriverPayoutForDispatch,
}));
vi.mock("@/lib/notifications/service", () => ({
  notifyCompletion: mocks.notifyCompletion,
  notifyBookingUpdate: mocks.notifyBookingUpdate,
}));

function tableClient(table: string) {
  return {
    insert: async (row: Record<string, unknown>) => {
      mocks.markers.push(row);
      return { error: mocks.markerError };
    },
    delete: () => ({
      eq: async (_column: string, id: string) => {
        mocks.markerDeletes.push(id);
        return { error: null };
      },
    }),
    select: () => ({
      eq: () => ({
        eq: () => ({
          maybeSingle: async () => (table === "rides" ? mocks.ride : mocks.parcel),
        }),
      }),
    }),
    update: (payload: Record<string, unknown>) => ({
      eq: async (_column: string, id: string) => {
        mocks.updates.push({ table, payload, id });
        return { error: mocks.updateError };
      },
    }),
  };
}

import { POST } from "./route";

const SECRET = "whsec_test";
const nowSec = () => Math.floor(Date.now() / 1000);

function eventPayload(overrides: Record<string, unknown> = {}) {
  return JSON.stringify({
    eventId: "evt-1",
    appId: "flash",
    jobId: "job-1",
    taskId: "task-1",
    status: "en-route",
    occurredAt: "2026-12-30T12:00:00.000Z",
    ...overrides,
  });
}

function signedRequest(
  raw: string,
  options: { timestamp?: string; signature?: string; secret?: string } = {},
): Request {
  const timestamp = options.timestamp ?? String(nowSec());
  const signature =
    options.signature ?? dispatchWebhookSignature(options.secret ?? SECRET, timestamp, raw);
  return new Request("http://localhost/api/dispatch/events", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-flash-timestamp": timestamp,
      "x-flash-signature": signature,
    },
    body: raw,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.secret = SECRET;
  mocks.hasClient = true;
  mocks.markerError = null;
  mocks.ride = {
    data: {
      id: "ride-1",
      user_id: "usr-1",
      reference: "RD-1234",
      number: "42",
      status: "accepted",
    },
    error: null,
  };
  mocks.parcel = { data: null, error: null };
  mocks.updateError = null;
  mocks.markerDeletes = [];
  mocks.updates = [];
  mocks.markers = [];
  mocks.releaseDriverPayoutForDispatch.mockResolvedValue(true);
  mocks.notifyCompletion.mockResolvedValue(undefined);
  mocks.notifyBookingUpdate.mockResolvedValue(undefined);
});

describe("POST /api/dispatch/events", () => {
  it("answers 503 when the webhook secret is not configured", async () => {
    mocks.secret = null;
    const response = await POST(signedRequest(eventPayload()));
    expect(response.status).toBe(503);
    expect(mocks.markers).toEqual([]);
  });

  it("rejects a bad signature before recording or updating anything", async () => {
    const response = await POST(signedRequest(eventPayload(), { secret: "wrong" }));
    expect(response.status).toBe(401);
    expect(mocks.markers).toEqual([]);
    expect(mocks.updates).toEqual([]);
  });

  it("rejects invalid JSON signed with the right secret", async () => {
    const response = await POST(signedRequest("{not-json"));
    expect(response.status).toBe(400);
    expect(mocks.markers).toEqual([]);
  });

  it("rejects another app's event and an unknown status", async () => {
    const otherApp = await POST(signedRequest(eventPayload({ appId: "scalmart" })));
    expect(otherApp.status).toBe(400);
    const unknown = await POST(signedRequest(eventPayload({ status: "teleported" })));
    expect(unknown.status).toBe(400);
    expect(mocks.markers).toEqual([]);
  });

  it("answers 503 when the database client is unavailable", async () => {
    mocks.hasClient = false;
    const response = await POST(signedRequest(eventPayload()));
    expect(response.status).toBe(503);
  });

  it("treats a repeated event id as an idempotent duplicate", async () => {
    mocks.markerError = { code: "23505", message: "duplicate key" };
    const response = await POST(signedRequest(eventPayload()));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true, duplicate: true });
    expect(mocks.markerDeletes).toEqual([]);
    expect(mocks.updates).toEqual([]);
    expect(mocks.notifyBookingUpdate).not.toHaveBeenCalled();
  });

  it("updates a linked ride, records the marker and pushes the status change", async () => {
    const response = await POST(signedRequest(eventPayload({ status: "arriving" })));
    expect(response.status).toBe(200);
    expect(mocks.markers).toEqual([
      {
        id: "evt-1",
        app_id: "flash",
        job_id: "job-1",
        task_id: "task-1",
        status: "arriving",
      },
    ]);
    expect(mocks.updates).toHaveLength(1);
    expect(mocks.updates[0].table).toBe("rides");
    expect(mocks.updates[0].id).toBe("ride-1");
    expect(mocks.updates[0].payload).toMatchObject({
      status: "arriving",
      dispatch_task_status: "arriving",
      dispatch_task_id: "task-1",
    });
    expect(typeof mocks.updates[0].payload.dispatch_status_synced_at).toBe("string");
    expect(mocks.notifyBookingUpdate).toHaveBeenCalledWith({
      userId: "usr-1",
      refType: "ride",
      refId: "ride-1",
      reference: "RD-1234",
      status: "arriving",
    });
    expect(mocks.releaseDriverPayoutForDispatch).not.toHaveBeenCalled();
    expect(mocks.markerDeletes).toEqual([]);
  });

  it("maps parcel statuses to the parcel vocabulary", async () => {
    mocks.ride = { data: null, error: null };
    mocks.parcel = {
      data: { id: "parcel-1", user_id: "usr-2", tracking_number: "PC-9", status: "accepted" },
      error: null,
    };
    const response = await POST(signedRequest(eventPayload({ status: "picked-up" })));
    expect(response.status).toBe(200);
    expect(mocks.updates[0].table).toBe("parcels");
    expect(mocks.updates[0].payload).toMatchObject({
      status: "picked up",
      dispatch_task_status: "picked-up",
    });
    expect(mocks.notifyBookingUpdate).toHaveBeenCalledWith({
      userId: "usr-2",
      refType: "parcel",
      refId: "parcel-1",
      reference: "PC-9",
      status: "picked-up",
    });
  });

  it("releases the driver payout and sends one completion notification on delivery", async () => {
    const response = await POST(signedRequest(eventPayload({ status: "delivered" })));
    expect(response.status).toBe(200);
    expect(mocks.updates[0].payload).toMatchObject({
      status: "completed",
      dispatch_task_status: "delivered",
    });
    expect(mocks.releaseDriverPayoutForDispatch).toHaveBeenCalledWith({ jobId: "job-1" });
    expect(mocks.notifyCompletion).toHaveBeenCalledWith({
      userId: "usr-1",
      refType: "ride",
      refId: "ride-1",
      reference: "RD-1234",
    });
    expect(mocks.notifyBookingUpdate).not.toHaveBeenCalled();
  });

  it("releases the marker and answers 409 when the booking is not linked yet", async () => {
    mocks.ride = { data: null, error: null };
    mocks.parcel = { data: null, error: null };
    const response = await POST(signedRequest(eventPayload()));
    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toMatchObject({ retry: true });
    expect(mocks.markerDeletes).toEqual(["evt-1"]);
    expect(mocks.updates).toEqual([]);
  });

  it("releases the marker and answers 500 when the booking update fails", async () => {
    mocks.updateError = { message: "boom" };
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await POST(signedRequest(eventPayload()));
    expect(response.status).toBe(500);
    expect(mocks.markerDeletes).toEqual(["evt-1"]);
    expect(mocks.notifyBookingUpdate).not.toHaveBeenCalled();
    logged.mockRestore();
  });

  it("still answers 200 when the lifecycle notification fails after the update", async () => {
    mocks.notifyBookingUpdate.mockRejectedValue(new Error("push down"));
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await POST(signedRequest(eventPayload()));
    expect(response.status).toBe(200);
    expect(mocks.updates).toHaveLength(1);
    expect(mocks.markerDeletes).toEqual([]);
    logged.mockRestore();
  });

  it("answers 200 even when the delivery payout release fails", async () => {
    mocks.releaseDriverPayoutForDispatch.mockRejectedValue(new Error("payout down"));
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await POST(signedRequest(eventPayload({ status: "delivered" })));
    expect(response.status).toBe(200);
    expect(mocks.notifyCompletion).toHaveBeenCalledTimes(1);
    expect(mocks.markerDeletes).toEqual([]);
    logged.mockRestore();
  });
});
