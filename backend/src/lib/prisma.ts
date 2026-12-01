import { PrismaClient } from "@prisma/client";

// Reuse a single PrismaClient instance across the app (avoids exhausting
// Postgres connections, especially important on a small single-VPS deployment).
export const prisma = new PrismaClient();
