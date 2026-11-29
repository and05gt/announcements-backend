import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import fs from "node:fs/promises";
import path from "node:path";
import { v2 as cloudinary } from "cloudinary";
import { createAuthUser } from "./helpers/auth.ts";
import app from "../app.ts";

vi.mock("cloudinary", () => ({
  v2: {
    config: vi.fn(),
    uploader: {
      upload: vi.fn().mockResolvedValue({
        secure_url:
          "https://res.cloudinary.com/demo/image/upload/v1/announcements/test.jpg",
      }),
      destroy: vi.fn().mockResolvedValue({ result: "ok" }),
    },
  },
}));

describe("POST /announcements", () => {
  let accessToken: string;

  beforeEach(async () => {
    const auth = await createAuthUser();
    accessToken = auth.accessToken;
  });

  it("creates announcement with image, calls Cloudinary and cleans up temp file in uploads/", async () => {
    const res = await request(app)
      .post("/announcements")
      .set("Authorization", `Bearer ${accessToken}`)
      .field("title", "Announcement with image")
      .field("description", "Test announcement with image")
      .field("price", "1000")
      .field("category", "sale")
      .attach("image", Buffer.from("fake-image-bytes"), {
        filename: "test_image.jpg",
        contentType: "image/jpeg",
      });

    const filesInUploads = await fs.readdir(path.resolve("uploads"));

    expect(res.status).toBe(201);
    expect(res.body.imageUrl).toBe(
      "https://res.cloudinary.com/demo/image/upload/v1/announcements/test.jpg",
    );
    expect(cloudinary.uploader.upload).toHaveBeenCalledTimes(1);
    expect(filesInUploads).toEqual([".gitkeep"]);
  });
});
