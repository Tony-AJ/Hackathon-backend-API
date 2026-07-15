import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client.js';

// betterAuth() must exist as a singleton before Nest's DI container is built
// (AuthModule.forRoot({ auth }) consumes it at module-decoration time), so it
// needs its own PrismaClient instead of the injected PrismaService.
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: 'postgresql',
  }),
  emailAndPassword: {
    enabled: true,
  },
  user: {
    additionalFields: {
      role: {
        type: 'string',
        defaultValue: 'PARTICIPANT',
        input: false, // can't be set at sign-up, server/admin sets it only
      },
    },
  },
});

export type Session = typeof auth.$Infer.Session;
