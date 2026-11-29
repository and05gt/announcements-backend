import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import app from "../app.ts";
import prisma from "../prisma/client.ts";
import { createTokens } from "../src/controllers/auth.controller.ts";

describe("Auth API", () => {
  describe("Unit tests", () => {
    it("createTokens: generates valid access (15m) and refresh (7d) JWT", async () => {
      const user = await prisma.user.create({
        data: {
          username: "token_user",
          email: "token@gmail.com",
          password: await bcrypt.hash("password123", 10),
          name: "Token User",
        },
      });

      const { accessToken, refreshToken } = await createTokens(user.id);

      const decodedAccess = jwt.verify(
        accessToken,
        process.env.JWT_SECRET!,
      ) as jwt.JwtPayload;
      const decodedRefresh = jwt.verify(
        refreshToken,
        process.env.JWT_SECRET!,
      ) as jwt.JwtPayload;

      expect(decodedAccess.sub).toBe(String(user.id));
      expect(decodedRefresh.sub).toBe(String(user.id));
      expect(decodedAccess.exp! - decodedAccess.iat!).toBe(900);
      expect(decodedRefresh.exp! - decodedRefresh.iat!).toBe(604800);

      const savedToken = await prisma.refreshToken.findFirst({
        where: { userId: user.id },
      });

      expect(savedToken?.token).toBe(refreshToken);
    });

    it("bcrypt: hashes the password and verifies it", async () => {
      const password = "password123";

      const hashed = await bcrypt.hash(password, 10);
      const matches = await bcrypt.compare(password, hashed);
      const wrongMatches = await bcrypt.compare("wrong_password", hashed);

      expect(hashed).not.toBe(password);
      expect(matches).toBe(true);
      expect(wrongMatches).toBe(false);
    });
  });

  describe("Integration tests", () => {
    describe("POST /auth/register", () => {
      it("returns 201 if the data is valid", async () => {
        const res = await request(app).post("/auth/register").send({
          username: "andrii",
          email: "andrii@gmail.com",
          password: "password123",
          name: "Andrii",
        });

        expect(res.status).toBe(201);
        expect(res.body).toHaveProperty("accessToken");
        expect(res.body).toHaveProperty("refreshToken");
        expect(res.body.user).not.toHaveProperty("password");
      });

      it("returns 409 if the username is already taken", async () => {
        await prisma.user.create({
          data: {
            username: "andrii",
            email: "different@gmail.com",
            password: await bcrypt.hash("password123", 10),
            name: "Andrii",
          },
        });

        const res = await request(app).post("/auth/register").send({
          username: "andrii",
          email: "example@gmail.com",
          password: "password123",
          name: "Other Andrii",
        });

        expect(res.status).toBe(409);
        expect(res.body).toHaveProperty("error");
      });

      it("returns 422 if the data is invalid", async () => {
        const res = await request(app).post("/auth/register").send({
          username: "an",
          email: "invalid_email",
          password: "123",
          name: "",
        });

        expect(res.status).toBe(422);
        expect(res.body).toHaveProperty("error");
        expect(res.body).toHaveProperty("details");
      });
    });

    describe("POST /auth/login", () => {
      beforeEach(async () => {
        await prisma.user.create({
          data: {
            username: "andrii",
            email: "andrii@gmail.com",
            password: await bcrypt.hash("password123", 10),
            name: "Andrii",
          },
        });
      });

      it("returns 200 if the credentials is valid", async () => {
        const res = await request(app).post("/auth/login").send({
          username: "andrii",
          password: "password123",
        });

        expect(res.status).toBe(200);
        expect(res.body).toHaveProperty("accessToken");
        expect(res.body).toHaveProperty("refreshToken");
        expect(res.body.user).not.toHaveProperty("password");
      });

      it("returns 401 if the password is incorrect", async () => {
        const res = await request(app).post("/auth/login").send({
          username: "andrii",
          password: "wrong_password",
        });

        expect(res.status).toBe(401);
      });

      it("returns 401 for a non-existent user", async () => {
        const res = await request(app).post("/auth/login").send({
          username: "nonexistent",
          password: "password123",
        });

        expect(res.status).toBe(401);
      });
    });
  });
});
