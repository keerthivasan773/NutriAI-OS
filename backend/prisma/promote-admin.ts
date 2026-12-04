import { PrismaClient, UserRole } from '@prisma/client';

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) {
    console.error('Usage: npx ts-node prisma/promote-admin.ts <user-email>');
    process.exit(1);
  }

  const prisma = new PrismaClient();
  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      console.error(`User not found: ${email}`);
      process.exit(1);
    }
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { role: UserRole.ADMIN },
      select: { id: true, email: true, role: true },
    });
    console.log(`Promoted ${updated.email} (${updated.id}) to role=${updated.role}`);
  } finally {
    await prisma.$disconnect();
  }
}

main();
