import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  upload: vi.fn(),
  destroy: vi.fn(),
  config: vi.fn(),
  currentUserId: vi.fn(),
  requireAdmin: vi.fn(),
  createAdminClient: vi.fn(),
  claimImageUpload: vi.fn(),
  mediaUpdate: vi.fn(),
  hasCloudinaryEnv: true,
  cloudName: "flash-test",
  cloudinaryFolder: "flash",
}));

vi.mock("server-only", () => ({}));
vi.mock("cloudinary", () => ({
  v2: {
    config: mocks.config,
    uploader: { upload: mocks.upload, destroy: mocks.destroy },
  },
}));
vi.mock("@/lib/env", () => ({
  getEnv: () => ({
    cloudinaryCloudName: mocks.cloudName,
    cloudinaryApiKey: "test-key",
    cloudinaryApiSecret: "test-secret",
    cloudinaryFolder: mocks.cloudinaryFolder,
  }),
  hasCloudinaryEnv: () => mocks.hasCloudinaryEnv,
}));
vi.mock("@/lib/auth/server", () => ({ currentUserId: mocks.currentUserId }));
vi.mock("@/lib/admin/auth", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: mocks.createAdminClient }));

import { uploadImageAction } from "./actions";
import { commitImageWrite } from "./cloudinary";
import { INCOMING_FORMAT, INCOMING_TRANSFORM } from "./transform";
import { isOwnedCloudinaryUrl } from "./url";

function file(bytes: Buffer, type = "image/jpeg"): File {
  return new File([new Uint8Array(bytes)], "photo.jpg", { type });
}

function jpegBytes(): Buffer {
  return Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
}

function form(bytes: Buffer, type?: string): FormData {
  const data = new FormData();
  data.set("file", file(bytes, type));
  return data;
}

function ownedResult(owner = "user-1", kind = "cover") {
  const publicId = `${mocks.cloudinaryFolder}/${owner}/${kind}/abc`;
  return {
    secure_url: `https://res.cloudinary.com/${mocks.cloudName}/image/upload/v123/${publicId}.webp`,
    public_id: publicId,
    format: "webp",
    bytes: 900,
    width: 1200,
    height: 800,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.hasCloudinaryEnv = true;
  mocks.cloudName = "flash-test";
  mocks.cloudinaryFolder = "flash";
  mocks.currentUserId.mockResolvedValue("user-1");
  mocks.requireAdmin.mockResolvedValue({ id: "admin-1", role: "admin" });
  mocks.upload.mockResolvedValue(ownedResult());
  mocks.destroy.mockResolvedValue(undefined);
  mocks.claimImageUpload.mockResolvedValue({ data: true, error: null });
  mocks.mediaUpdate.mockResolvedValue({ error: null });
  mocks.createAdminClient.mockReturnValue({
    rpc: mocks.claimImageUpload,
    from: () => ({
      update: (payload: unknown) => {
        mocks.mediaUpdate(payload);
        return {
          eq: () => ({
            eq: async () => ({ error: null }),
          }),
        };
      },
    }),
  });
});

describe("uploadImageAction boundary", () => {
  it("rejects a file over 8 MB before any provider call", async () => {
    const bytes = Buffer.alloc(8 * 1024 * 1024 + 1);
    bytes[0] = 0xff;
    bytes[1] = 0xd8;
    bytes[2] = 0xff;

    const result = await uploadImageAction(form(bytes), "cover", "biz-1");

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/8 MB/);
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
  });

  it("rejects a byte/MIME mismatch before any provider call", async () => {
    const result = await uploadImageAction(form(Buffer.from("<svg onload=alert(1)>")), "dish", "biz-1");

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/JPEG, PNG, WebP, AVIF or HEIC/);
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it("rejects missing credentials before reading the session or calling the provider", async () => {
    mocks.hasCloudinaryEnv = false;

    const result = await uploadImageAction(form(jpegBytes()), "cover", "biz-1");

    expect(result).toMatchObject({ ok: false, demo: true });
    if (!result.ok) {
      expect(result.error).not.toMatch(/catalogue/i);
      expect(result.error).toMatch(/uploads are unavailable|photo is required/i);
    }
    expect(mocks.currentUserId).not.toHaveBeenCalled();
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it("uploads with the exact incoming transform, webp and never f_auto", async () => {
    const result = await uploadImageAction(form(jpegBytes()), "cover", "biz-1");

    expect(result.ok).toBe(true);
    expect(mocks.upload).toHaveBeenCalledTimes(1);

    const [dataUri, options] = mocks.upload.mock.calls[0];
    expect(dataUri).toMatch(/^data:image\/jpeg;base64,/);
    expect(options).toMatchObject({
      folder: "flash/user-1/cover",
      resource_type: "image",
      overwrite: false,
      unique_filename: true,
      format: INCOMING_FORMAT,
    });
    expect(options.format).toBe("webp");
    expect(options.transformation).toEqual({
      crop: "limit",
      width: 2400,
      height: 2400,
      quality: "auto:good",
    });
    expect(options.transformation).toEqual(INCOMING_TRANSFORM);
    expect(options.transformation).not.toHaveProperty("fetch_format");
    expect(JSON.stringify(options)).not.toContain("f_auto");
    expect(mocks.claimImageUpload).toHaveBeenCalledWith(
      "claim_image_upload",
      expect.objectContaining({
        p_user_id: "user-1",
        p_business_id: "biz-1",
        p_kind: "cover",
      }),
    );
    expect(mocks.mediaUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "stored",
        public_id: "flash/user-1/cover/abc",
        url: ownedResult().secure_url,
      }),
    );

    if (result.ok) {
      expect(result.data.url).toBe(ownedResult().secure_url);
      expect(result.data.publicId).toBe("flash/user-1/cover/abc");
      expect(isOwnedCloudinaryUrl(result.data.url, "user-1")).toBe(true);
    }
  });

  it("destroys and rejects an asset returned outside the signed-in uploader's folder", async () => {
    mocks.upload.mockResolvedValue(ownedResult("user-2"));

    const result = await uploadImageAction(form(jpegBytes()), "cover", "biz-1");

    expect(result.ok).toBe(false);
    expect(mocks.destroy).toHaveBeenCalledWith("flash/user-2/cover/abc", { invalidate: true });
    expect(mocks.mediaUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ status: "discarded" }),
    );
  });

  it("destroys and rejects a stored master that was not converted to webp", async () => {
    const result = ownedResult();
    mocks.upload.mockResolvedValue({
      ...result,
      format: "jpg",
      secure_url: result.secure_url.replace(/\.webp$/, ".jpg"),
    });

    const upload = await uploadImageAction(form(jpegBytes()), "cover", "biz-1");

    expect(upload.ok).toBe(false);
    expect(mocks.destroy).toHaveBeenCalledWith("flash/user-1/cover/abc", { invalidate: true });
    expect(mocks.mediaUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ status: "discarded" }),
    );
  });

  it("refuses a seller upload without a business before touching the provider", async () => {
    const result = await uploadImageAction(form(jpegBytes()), "cover");

    expect(result).toEqual({
      ok: false,
      error: "Choose your business before uploading a photo.",
    });
    expect(mocks.claimImageUpload).not.toHaveBeenCalled();
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it("refuses an upload when the business claim rejects ownership or quota", async () => {
    mocks.claimImageUpload.mockResolvedValue({ data: false, error: null });

    const result = await uploadImageAction(form(jpegBytes()), "dish", "biz-other");

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/upload limit|cannot accept photos/i);
    expect(mocks.claimImageUpload).toHaveBeenCalledWith(
      "claim_image_upload",
      expect.objectContaining({ p_business_id: "biz-other", p_kind: "dish" }),
    );
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it("discards the reserved quota when the provider upload fails", async () => {
    mocks.upload.mockRejectedValue(new Error("provider down"));

    const result = await uploadImageAction(form(jpegBytes()), "poster", "biz-events");

    expect(result.ok).toBe(false);
    expect(mocks.mediaUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ status: "discarded" }),
    );
  });
});

describe("promo upload boundary", () => {
  it("uses the admin's folder and never the customer session", async () => {
    mocks.upload.mockResolvedValue(ownedResult("admin-1", "promo"));

    const result = await uploadImageAction(form(jpegBytes()), "promo");

    expect(result.ok).toBe(true);
    expect(mocks.requireAdmin).toHaveBeenCalledTimes(1);
    expect(mocks.currentUserId).not.toHaveBeenCalled();
    const [, options] = mocks.upload.mock.calls[0];
    expect(options.folder).toBe("flash/admin-1/promo");
    if (result.ok) {
      expect(result.data.publicId).toBe("flash/admin-1/promo/abc");
      expect(isOwnedCloudinaryUrl(result.data.url, "admin-1")).toBe(true);
    }
  });

  it("refuses a non-admin upload before reading the file", async () => {
    mocks.requireAdmin.mockResolvedValue(null);

    const result = await uploadImageAction(form(jpegBytes()), "promo");

    expect(result).toEqual({
      ok: false,
      error: "Only an administrator can upload a promo flyer.",
    });
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.currentUserId).not.toHaveBeenCalled();
  });

  it("uses admin-editor wording when Cloudinary is not configured", async () => {
    mocks.hasCloudinaryEnv = false;

    const result = await uploadImageAction(form(jpegBytes()), "promo");

    expect(result).toMatchObject({ ok: false, demo: true });
    if (!result.ok) expect(result.error).toMatch(/Publish a text-led banner/);
    expect(mocks.requireAdmin).not.toHaveBeenCalled();
    expect(mocks.currentUserId).not.toHaveBeenCalled();
  });
});

describe("commitImageWrite cleanup contract", () => {
  it("destroys the previous asset after the write succeeds", async () => {
    const write = vi.fn().mockResolvedValue("written");

    await expect(
      commitImageWrite({
        newPublicId: "flash/user-1/cover/new",
        previousPublicId: "flash/user-1/cover/old",
        write,
      }),
    ).resolves.toBe("written");

    expect(write).toHaveBeenCalledTimes(1);
    expect(mocks.destroy).toHaveBeenCalledTimes(1);
    expect(mocks.destroy).toHaveBeenCalledWith("flash/user-1/cover/old", { invalidate: true });
  });

  it("destroys the new asset when the database write fails and keeps the old one", async () => {
    const write = vi.fn().mockRejectedValue(new Error("database write failed"));

    await expect(
      commitImageWrite({
        newPublicId: "flash/user-1/cover/new",
        previousPublicId: "flash/user-1/cover/old",
        write,
      }),
    ).rejects.toThrow("database write failed");

    expect(mocks.destroy).toHaveBeenCalledTimes(1);
    expect(mocks.destroy).toHaveBeenCalledWith("flash/user-1/cover/new", { invalidate: true });
  });

  it("leaves an unchanged asset alone on replace", async () => {
    const write = vi.fn().mockResolvedValue(undefined);

    await commitImageWrite({
      newPublicId: "flash/user-1/cover/same",
      previousPublicId: "flash/user-1/cover/same",
      write,
    });

    expect(mocks.destroy).not.toHaveBeenCalled();
  });

  it("destroys the previous asset when the write replaces it with a catalogue photo", async () => {
    const write = vi.fn().mockResolvedValue(undefined);

    await commitImageWrite({
      newPublicId: null,
      previousPublicId: "flash/user-1/cover/old",
      write,
    });

    expect(mocks.destroy).toHaveBeenCalledWith("flash/user-1/cover/old", { invalidate: true });
  });

  it("never destroys the existing asset when a failed write uploaded nothing", async () => {
    const write = vi.fn().mockRejectedValue(new Error("database write failed"));

    await expect(
      commitImageWrite({
        newPublicId: "flash/user-1/cover/old",
        uploadedPublicId: null,
        previousPublicId: "flash/user-1/cover/old",
        write,
      }),
    ).rejects.toThrow("database write failed");

    expect(mocks.destroy).not.toHaveBeenCalled();
  });
});
