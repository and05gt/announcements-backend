import prisma from "../../prisma/client.ts";

export const cleanDatabase = async () => {
  await prisma.announcement.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();
};
