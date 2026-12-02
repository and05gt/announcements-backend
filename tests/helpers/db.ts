import prisma from "../../prisma/client.js";

export const cleanDatabase = async () => {
  await prisma.announcement.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();
};
