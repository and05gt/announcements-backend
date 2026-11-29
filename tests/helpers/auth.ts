import prisma from "../../prisma/client.ts";
import { createTokens } from "../../src/controllers/auth.controller.ts";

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
