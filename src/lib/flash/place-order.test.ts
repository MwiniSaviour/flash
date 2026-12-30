import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  writes: [] as { table: string; payload: unknown }[],
  deletes: [] as { table: string; id: string }[],
  updates: [] as { table: string; payload: unknown }[],
  linesError: null as { message: string } | null,
  paystackConfigured: vi.fn(() => true),
  startCheckout: vi.fn(),
  revalidatePath: vi.fn(),
  archivedBusiness: false,
  menuItems: [] as Record<string, unknown>[],
  client: null as unknown,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/auth/server", () => ({
  currentUserId: async () => "user-1",
  currentClerkIdentity: async () => ({ email: "customer@example.test", name: "Ama" }),
}));
vi.mock("@/lib/dispatch/client", () => ({
  cancelDispatchJob: vi.fn(),
  createDispatchJob: vi.fn(),
  dispatchConfigured: () => false,
}));
vi.mock("@/lib/env", () => ({ getEnv: () => ({}) }));
vi.mock("@/lib/media/cloudinary", () => ({ commitImageWrite: vi.fn() }));
vi.mock("@/lib/media/seller-images", () => ({
  requireOwnedSellerImage: vi.fn(),
  sellerImageAlt: vi.fn(),
}));
vi.mock("@/lib/media/url", () => ({ publicIdFromUrl: vi.fn() }));
vi.mock("@/lib/references", () => ({ newDatedReference: () => "SD-20261226-ABCD1234" }));
vi.mock("@/lib/payments/paystack", () => ({ paystackConfigured: mocks.paystackConfigured }));
vi.mock("@/lib/payments/commission", async () => {
  const actual = await vi.importActual<typeof import("@/lib/payments/commission-math")>(
    "@/lib/payments/commission-math",
  );
  return { ...actual, platformSettings: async () => actual.DEMO_SETTINGS };
});
vi.mock("@/lib/payments/service", () => ({
  confirmDelivery: vi.fn(),
  recordCashCommission: vi.fn(),
  startCheckout: mocks.startCheckout,
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => mocks.client }));
vi.mock("@/lib/notifications/service", () => ({
  notifyCompletion: vi.fn(),
  notifyManagerNewSale: vi.fn(),
  notifyPurchaseConfirmed: vi.fn(),
  notifyVendorNewOrder: vi.fn(),
}));
vi.mock("./profile", () => ({
  ensureProfile: async () => ({ name: "Ama", email: "customer@example.test" }),
}));
vi.mock("./repository", () => ({ isBusinessAccount: async () => false }));

import { placeOrder } from "./actions";

const RESTAURANT = {
  id: "rst-1",
  name: "Auntie Muni",
  delivery_fee: 8,
  distance_km: 2.1,
  eta_minutes: 28,
  discount_percent: 0,
  owner_user_id: "owner-1",
  seller_user_id: "seller-1",
  business_id: "biz-1",
};

const MENU_ITEMS = [
  {
    id: "mi-jollof",
    restaurant_id: "rst-1",
    name: "Jollof",
    price: 45,
    discount_percent: 0,
    discount_starts_at: null,
    discount_ends_at: null,
    menu_item_sizes: [{ id: "size-large", name: "Large", price: 50 }],
    menu_item_toppings: [{ id: "top-egg", name: "Egg", price: 5 }],
  },
];

function createClient() {
  return {
    from(table: string) {
      return {
        select() {
          return {
            eq() {
              return {
                maybeSingle: async () => ({
                  data:
                    table === "profiles"
                      ? { id: "user-1", name: "Ama", email: "customer@example.test" }
                      : table === "restaurants"
                        ? RESTAURANT
                        : table === "businesses"
                          ? {
                              archived_at: mocks.archivedBusiness
                                ? "2026-12-28T10:00:00.000Z"
                                : null,
                            }
                          : null,
                  error: null,
                }),
              };
            },
            in() {
              return {
                eq: async () => ({
                  data: table === "menu_items" ? mocks.menuItems : [],
                  error: null,
                }),
              };
            },
            eq2: vi.fn(),
          };
        },
        insert(payload: unknown) {
          mocks.writes.push({ table, payload });
          return Promise.resolve({
            error: table === "order_lines" ? mocks.linesError : null,
          });
        },
        delete() {
          return {
            eq: async (column: string, value: string) => {
              mocks.deletes.push({ table, id: value });
              return { error: null };
            },
          };
        },
        update(payload: unknown) {
          mocks.updates.push({ table, payload });
          return {
            eq() {
              return {
                eq: async () => ({ error: null }),
              };
            },
          };
        },
      };
    },
  };
}

const INPUT = {
  restaurantId: "rst-1",
  fulfilment: "delivery" as const,
  address: "12 Oxford Street",
  paymentMethod: "online" as const,
  lines: [
    {
      menuItemId: "mi-jollof",
      size: "size-large",
      toppings: ["top-egg"],
      quantity: 1,
    },
  ],
};

beforeEach(() => {
  mocks.writes = [];
  mocks.deletes = [];
  mocks.updates = [];
  mocks.linesError = null;
  mocks.menuItems = MENU_ITEMS as unknown as Record<string, unknown>[];
  mocks.paystackConfigured.mockReturnValue(true);
  mocks.revalidatePath.mockReset();
  mocks.archivedBusiness = false;
  mocks.startCheckout.mockReset();
  mocks.startCheckout.mockResolvedValue({
    reference: "SD-PAY-1",
    checkoutUrl: "https://checkout.paystack.com/abc",
    accessCode: "access_abc",
    amountPesewas: 6300,
    email: "customer@example.test",
    demo: false,
  });
  mocks.client = createClient();
});

describe("placeOrder PostgREST writes", () => {
  it("inserts the order and its lines as separate resources and returns the Paystack checkout", async () => {
    const result = await placeOrder(INPUT);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.checkoutUrl).toBe("https://checkout.paystack.com/abc");
    expect(result.data.checkout).toEqual({
      reference: "SD-PAY-1",
      accessCode: "access_abc",
      amountPesewas: 6300,
      email: "customer@example.test",
      checkoutUrl: "https://checkout.paystack.com/abc",
    });

    const orderInsert = mocks.writes.find((write) => write.table === "orders");
    const lineInsert = mocks.writes.find((write) => write.table === "order_lines");
    expect(orderInsert?.payload).not.toHaveProperty("order_lines");
    expect(orderInsert?.payload).toMatchObject({
      restaurant_id: "rst-1",
      business_id: "biz-1",
      seller_user_id: "seller-1",
    });
    expect(lineInsert?.payload).toEqual([
      expect.objectContaining({
        order_id: result.data.id,
        menu_item_id: "mi-jollof",
        quantity: 1,
        price: 55,
        business_id: "biz-1",
        seller_user_id: "seller-1",
      }),
    ]);
    expect(mocks.startCheckout).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "order",
        orderId: result.data.id,
        businessId: "biz-1",
      }),
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/bookings");
  });

  it("rejects a line whose menu item belongs to another kitchen", async () => {
    mocks.menuItems = [{ ...MENU_ITEMS[0], restaurant_id: "rst-other" }];

    await expect(placeOrder(INPUT)).resolves.toEqual({
      ok: false,
      error: "One of those items is no longer on the menu.",
    });
    expect(mocks.writes.some((write) => write.table === "orders")).toBe(false);
    expect(mocks.startCheckout).not.toHaveBeenCalled();
  });

  it("rejects an archived kitchen before writing the order", async () => {
    mocks.archivedBusiness = true;
    mocks.client = createClient();

    await expect(placeOrder(INPUT)).resolves.toEqual({
      ok: false,
      error: "That kitchen is no longer available.",
    });
    expect(mocks.writes).toEqual([]);
    expect(mocks.startCheckout).not.toHaveBeenCalled();
  });

  it("removes the order when the lines cannot be saved", async () => {
    mocks.linesError = { message: "insert failed" };

    await expect(placeOrder(INPUT)).resolves.toEqual({
      ok: false,
      error: "We could not place that order. Try again.",
    });

    const orderInsert = mocks.writes.find((write) => write.table === "orders");
    const orderId = (orderInsert?.payload as { id: string }).id;
    expect(mocks.deletes).toEqual([{ table: "orders", id: orderId }]);
    expect(mocks.startCheckout).not.toHaveBeenCalled();
  });

  it("cleans up the order and fails honestly when Paystack cannot start", async () => {
    mocks.startCheckout.mockRejectedValue(new Error("Paystack unavailable"));

    await expect(placeOrder(INPUT)).resolves.toEqual({
      ok: false,
      error: "We could not start the payment. No order was placed.",
    });

    const orderInsert = mocks.writes.find((write) => write.table === "orders");
    const orderId = (orderInsert?.payload as { id: string }).id;
    expect(mocks.updates).toEqual([{ table: "payments", payload: { status: "failed" } }]);
    expect(mocks.deletes).toEqual([{ table: "orders", id: orderId }]);
  });
});
