import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const connectionString =
  process.env.DATABASE_URL_DIRECT || process.env.DATABASE_URL || "";

if (!connectionString) {
  console.error(
    "[prisma] FATAL: No database connection string found. " +
    "Set DATABASE_URL or DATABASE_URL_DIRECT environment variable."
  );
}

const globalForPrisma = globalThis as unknown as { prisma: InstanceType<typeof PrismaClient> };

function createPrismaClient() {
  try {
    console.log("[prisma] Creating client with connection string:", connectionString ? connectionString.replace(/\/\/.*@/, "//***@") : "EMPTY");
    const adapter = new PrismaPg(connectionString);
    return new PrismaClient({ adapter });
  } catch (err) {
    console.error("[prisma] Failed to create PrismaClient:", err);
    throw err;
  }
}

export const prisma = globalForPrisma.prisma || createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export default prisma;
