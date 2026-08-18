import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } },
) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return new NextResponse("Non autorisé", { status: 401 });
  }

  const messageId = params.id;

  try {
    await prisma.message.updateMany({
      where: {
        id: messageId,
        destinataireId: session.user.id, // Sécurité: on ne peut marquer que les messages qui nous sont destinés
      },
      data: { lu: true },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return new NextResponse("Erreur interne du serveur", { status: 500 });
  }
}
