import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import fs from "node:fs/promises";
import path from "node:path";
import { v2 as cloudinary } from "cloudinary";
import prisma from "../prisma/client.ts";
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

describe("Announcements API", () => {
  describe("POST /announcements", () => {
    let accessToken: string;

    beforeEach(async () => {
      const auth = await createAuthUser();
      accessToken = auth.accessToken;
    });

    it("returns 201 and creates an announcement when data and token are valid", async () => {
      const res = await request(app)
        .post("/announcements")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          title: "Test announcement",
          description: "Test announcement",
          price: 1000,
          category: "sale",
        });

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty("id");
      expect(res.body.user.username).toBe("test_user");
    });

    it("returns 201 and creates announcement with image, calls Cloudinary and cleans up temp file in uploads/", async () => {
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

    it("returns 401 if Authorization header is missing", async () => {
      const res = await request(app).post("/announcements").send({
        title: "Test announcement",
        description: "Test announcement",
        price: 1000,
        category: "sale",
      });

      expect(res.status).toBe(401);
    });

    it("returns 401 with an invalid token", async () => {
      const res = await request(app)
        .post("/announcements")
        .set("Authorization", "Bearer invalid_token")
        .send({
          title: "Test announcement",
          description: "Test announcement",
          price: 1000,
          category: "sale",
        });

      expect(res.status).toBe(401);
    });

    it("returns 422 if required fields are missing", async () => {
      const res = await request(app)
        .post("/announcements")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({});

      expect(res.status).toBe(422);
      expect(res.body.error).toBe("Validation failed");
      expect(res.body.details).toHaveProperty("title");
      expect(res.body.details).toHaveProperty("description");
    });
  });

  describe("PATCH /announcements/:id", () => {
    let ownerToken: string;
    let otherUserToken: string;
    let announcementId: number;

    beforeEach(async () => {
      const owner = await createAuthUser({
        username: "owner",
        email: "owner@gmail.com",
      });
      ownerToken = owner.accessToken;

      const other = await createAuthUser({
        username: "other",
        email: "other@gmail.com",
      });
      otherUserToken = other.accessToken;

      const announcement = await prisma.announcement.create({
        data: {
          title: "Test announcement",
          description: "Test announcement",
          price: 1000,
          category: "sale",
          userId: owner.user.id,
        },
      });
      announcementId = announcement.id;
    });

    it("returns 200 and updates own announcement", async () => {
      const res = await request(app)
        .patch(`/announcements/${announcementId}`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({ title: "Updated test announcement" });

      expect(res.status).toBe(200);
      expect(res.body.title).toBe("Updated test announcement");
    });

    it("returns 403 when trying to update another user's announcement", async () => {
      const res = await request(app)
        .patch(`/announcements/${announcementId}`)
        .set("Authorization", `Bearer ${otherUserToken}`)
        .send({ title: "Updated test announcement" });

      expect(res.status).toBe(403);
    });

    it("returns 404 if announcement not found", async () => {
      const res = await request(app)
        .patch("/announcements/999999")
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({ title: "Updated test announcement" });

      expect(res.status).toBe(404);
    });
  });

  describe("DELETE /announcements/:id", () => {
    let ownerToken: string;
    let otherUserToken: string;
    let announcementId: number;

    beforeEach(async () => {
      const owner = await createAuthUser({
        username: "owner",
        email: "owner@gmail.com",
      });
      ownerToken = owner.accessToken;

      const other = await createAuthUser({
        username: "other",
        email: "other@gmail.com",
      });
      otherUserToken = other.accessToken;

      const announcement = await prisma.announcement.create({
        data: {
          title: "Test announcement",
          description: "Test announcement",
          price: 1000,
          category: "sale",
          userId: owner.user.id,
        },
      });
      announcementId = announcement.id;
    });

    it("returns 204 and deletes own announcement", async () => {
      const res = await request(app)
        .delete(`/announcements/${announcementId}`)
        .set("Authorization", `Bearer ${ownerToken}`);

      const deleted = await prisma.announcement.findUnique({
        where: { id: announcementId },
      });

      expect(res.status).toBe(204);
      expect(deleted).toBeNull();
    });

    it("returns 401 with an invalid token", async () => {
      const res = await request(app)
        .delete(`/announcements/${announcementId}`)
        .set("Authorization", "Bearer invalid_token");

      expect(res.status).toBe(401);
    });

    it("returns 403 when trying to delete another user's announcement", async () => {
      const res = await request(app)
        .delete(`/announcements/${announcementId}`)
        .set("Authorization", `Bearer ${otherUserToken}`);

      expect(res.status).toBe(403);
    });
  });
});
