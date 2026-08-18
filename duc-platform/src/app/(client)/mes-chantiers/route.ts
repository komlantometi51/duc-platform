import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "../auth/[...nextauth]/route";
import { prisma } from "@/lib/prisma";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { v4 as uuidv4 } from "uuid";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return new NextResponse("Non autorisé", { status: 401 });
  }

  const formData = await req.formData();
  const file = formData.get("file") as File;
  const nom = formData.get("nom") as string;
  const projetId = formData.get("projetId") as string;

  if (!file || !nom || !projetId) {
    return new NextResponse("Données manquantes", { status: 400 });
  }

  // 3. Faille de sécurité : vérifier que le projet appartient bien à l'utilisateur
  const projet = await prisma.projetConstruction.findFirst({
    where: {
      id: projetId,
      clientId: session.user.id,
    },
  });

  if (!projet) {
    return new NextResponse("Projet non trouvé ou accès non autorisé", {
      status: 403,
    });
  }

  const fileExtension = file.name.split(".").pop();
  const fileName = `${uuidv4()}.${fileExtension}`;
  const filePath = `${session.user.id}/${fileName}`;

  const { error: uploadError } = await supabaseAdmin.storage
    .from("duc-documents")
    .upload(filePath, file);

  if (uploadError) {
    console.error("Supabase upload error:", uploadError);
    return new NextResponse("Erreur lors de l'upload du fichier", {
      status: 500,
    });
  }

  try {
    const newDocument = await prisma.document.create({
      data: {
        nom,
        url: filePath, // Nous stockons le chemin, pas une URL publique
        statut: "EN_ATTENTE",
        ownerId: session.user.id,
        projetId: projetId,
      },
      include: { owner: { select: { nom: true, prenom: true } } },
    });

    return NextResponse.json(newDocument);
  } catch (dbError) {
    console.error("Prisma error:", dbError);
    // Idéalement, il faudrait supprimer le fichier de Supabase si l'écriture en BDD échoue
    return new NextResponse("Erreur lors de la sauvegarde du document", {
      status: 500,
    });
  }
}
