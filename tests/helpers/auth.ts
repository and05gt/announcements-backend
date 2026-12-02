import prisma from "../../prisma/client.js";
import { createTokens } from "../../src/controllers/auth.controller.js";

export const createAuthUser = async (
  overrides: Partial<{
    username: string;
    email: string;
    name: string;
  }> = {},
) => {
  const user = await prisma.user.create({
    data: {
      username: overrides.username ?? "test_user",
      email: overrides.email ?? "test_user@gmail.com",
      password: "test_hash",
      name: overrides.name ?? "Test User",
    },
  });

  const { accessToken } = await createTokens(user.id);

  return { user, accessToken };
};
