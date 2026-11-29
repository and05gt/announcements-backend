import { vi, beforeEach, afterAll } from "vitest";
import { cleanDatabase } from "./helpers/db.ts";
import prisma from "../prisma/client.ts";

if (!process.env.DATABASE_URL?.includes("test")) {
  throw new Error(
    "ABORTING: Tests must run against a test database (DATABASE_URL must contain 'test')!",
  );
}

beforeEach(async () => {
  await cleanDatabase();
  vi.clearAllMocks();
});

afterAll(async () => {
  await cleanDatabase();
  await prisma.$disconnect();
});
