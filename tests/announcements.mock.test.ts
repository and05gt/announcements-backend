import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import fs from "node:fs/promises";
import path from "node:path";
import { v2 as cloudinary } from "cloudinary";
import { createAuthUser } from "./helpers/auth.js";
import app from "../app.js";
import prisma from "../prisma/client.js";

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

describe("Announcements API with mock data", () => {
  let accessToken: string;
  let userId: number;

  beforeEach(async () => {
    const auth = await createAuthUser();
    accessToken = auth.accessToken;
    userId = auth.user.id;
  });

  it("POST /announcements - creates announcement with image, calls Cloudinary and cleans up temp file in uploads/", async () => {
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

  it("POST /announcements - cleans up temp file in uploads/ even when Cloudinary upload fails", async () => {
    vi.mocked(cloudinary.uploader.upload).mockRejectedValueOnce(
      new Error("Cloudinary service unavailable"),
    );

    const res = await request(app)
      .post("/announcements")
      .set("Authorization", `Bearer ${accessToken}`)
      .field("title", "Announcement with failed upload")
      .field("description", "Test cleanup when Cloudinary fails")
      .field("price", "1000")
      .field("category", "sale")
      .attach("image", Buffer.from("fake-image-bytes"), {
        filename: "failed_image.jpg",
        contentType: "image/jpeg",
      });

    const filesInUploads = await fs.readdir(path.resolve("uploads"));
    const announcementsInDb = await prisma.announcement.findMany();

    expect(res.status).toBe(500);
    expect(cloudinary.uploader.upload).toHaveBeenCalledTimes(1);
    expect(filesInUploads).toEqual([".gitkeep"]);
    expect(announcementsInDb).toHaveLength(0);
  });

  it("POST /announcements - returns 422 and cleans up temp file in uploads/ when validation fails", async () => {
    const res = await request(app)
      .post("/announcements")
      .set("Authorization", `Bearer ${accessToken}`)
      .field("title", "Ab")
      .field("description", "Short")
      .field("price", "-10")
      .field("category", "sale")
      .attach("image", Buffer.from("fake-image-bytes"), {
        filename: "invalid_request_image.jpg",
        contentType: "image/jpeg",
      });

    const filesInUploads = await fs.readdir(path.resolve("uploads"));

    expect(res.status).toBe(422);
    expect(res.body.error).toBe("Validation failed");
    expect(cloudinary.uploader.upload).not.toHaveBeenCalled();
    expect(filesInUploads).toEqual([".gitkeep"]);
  });

  it("PATCH /announcements/:id - returns 200, updates imageUrl and destroys previous image in Cloudinary", async () => {
    const announcementWithImage = await prisma.announcement.create({
      data: {
        title: "Announcement with old photo",
        description: "Test description for updating photo",
        price: 1500,
        category: "sale",
        imageUrl:
          "https://res.cloudinary.com/demo/image/upload/v1730000000/announcements/old_photo.jpg",
        userId,
      },
    });

    vi.mocked(cloudinary.uploader.upload).mockResolvedValueOnce({
      secure_url:
        "https://res.cloudinary.com/demo/image/upload/v1730000001/announcements/new_photo.jpg",
    } as never);

    const res = await request(app)
      .patch(`/announcements/${announcementWithImage.id}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .attach("image", Buffer.from("new-fake-image-bytes"), {
        filename: "new_photo.jpg",
        contentType: "image/jpeg",
      });

    const filesInUploads = await fs.readdir(path.resolve("uploads"));

    expect(res.status).toBe(200);
    expect(res.body.imageUrl).toBe(
      "https://res.cloudinary.com/demo/image/upload/v1730000001/announcements/new_photo.jpg",
    );
    expect(cloudinary.uploader.upload).toHaveBeenCalledTimes(1);
    expect(cloudinary.uploader.destroy).toHaveBeenCalledTimes(1);
    expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(
      "announcements/old_photo",
    );
    expect(filesInUploads).toEqual([".gitkeep"]);
  });

  it("DELETE /announcements/:id - returns 204, deletes announcement with image and destroys image in Cloudinary", async () => {
    const announcementWithImage = await prisma.announcement.create({
      data: {
        title: "Announcement with image to delete",
        description: "Test description for deleting announcement with image",
        price: 2000,
        category: "sale",
        imageUrl:
          "https://res.cloudinary.com/demo/image/upload/v1730000000/announcements/photo_to_delete.jpg",
        userId,
      },
    });

    const res = await request(app)
      .delete(`/announcements/${announcementWithImage.id}`)
      .set("Authorization", `Bearer ${accessToken}`);

    const deletedInDb = await prisma.announcement.findUnique({
      where: { id: announcementWithImage.id },
    });

    expect(res.status).toBe(204);
    expect(deletedInDb).toBeNull();
    expect(cloudinary.uploader.destroy).toHaveBeenCalledTimes(1);
    expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(
      "announcements/photo_to_delete",
    );
  });
});
