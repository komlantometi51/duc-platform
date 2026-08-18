import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { prisma } from "@/lib/prisma";
import { supabaseAdmin } from "@/lib/supabase-admin";

export async function GET(
  req: Request,
  { params }: { params: { id: string } },
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return new NextResponse("Non autorisé", { status: 401 });
  }

  const document = await prisma.document.findUnique({
    where: { id: params.id },
  });

  if (!document) {
    return new NextResponse("Document non trouvé", { status: 404 });
  }

  // Vérification des permissions : l'utilisateur est le propriétaire OU est un admin
  if (document.ownerId !== session.user.id && session.user.role !== "ADMIN") {
    return new NextResponse("Accès refusé", { status: 403 });
  }

  const { data, error } = await supabaseAdmin.storage
    .from("duc-documents")
    .createSignedUrl(document.url, 60); // Le lien est valide pendant 60 secondes

  if (error) {
    console.error("Supabase signed URL error:", error);
    return new NextResponse("Impossible de générer le lien de téléchargement", {
      status: 500,
    });
  }

  return NextResponse.redirect(data.signedUrl);
}
