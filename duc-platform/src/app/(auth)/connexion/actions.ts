"use server";

import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { prisma } from "@/lib/prisma";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { revalidatePath } from "next/cache";
import { StatutMateriau } from "@prisma/client";
import { v4 as uuidv4 } from "uuid";

async function checkAdmin() {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    throw new Error("Accès non autorisé");
  }
  return session;
}

const RapportSchema = z.object({
  contenu: z.string().min(10, "Le contenu est trop court."),
  dateVisite: z.string().date("Date invalide."),
});

export async function createRapport(
  projetId: string,
  prevState: any,
  formData: FormData,
) {
  const session = await checkAdmin();

  const validatedFields = RapportSchema.safeParse({
    contenu: formData.get("contenu"),
    dateVisite: formData.get("dateVisite"),
  });

  if (!validatedFields.success) {
    return {
      message: "Erreur de validation.",
      errors: validatedFields.error.flatten().fieldErrors,
    };
  }

  const photos = formData.getAll("photos") as File[];
  const photoUrls: string[] = [];

  for (const photo of photos) {
    if (photo.size > 0) {
      const fileName = `${projetId}/${uuidv4()}.${photo.name.split(".").pop()}`;
      const { error } = await supabaseAdmin.storage
        .from("duc-photos-chantier")
        .upload(fileName, photo);
      if (error) {
        return { message: `Erreur d'upload: ${error.message}` };
      }
      photoUrls.push(fileName);
    }
  }

  try {
    const projet = await prisma.projetConstruction.findUnique({
      where: { id: projetId },
      select: { clientId: true },
    });

    await prisma.rapportChantier.create({
      data: {
        ...validatedFields.data,
        dateVisite: new Date(validatedFields.data.dateVisite),
        photosUrl: photoUrls,
        projetId: projetId,
      },
    });

    // Notifier le client via la messagerie
    if (projet?.clientId) {
      await prisma.message.create({
        data: {
          contenu: `Un nouveau rapport de chantier a été publié. Vous pouvez le consulter et le télécharger depuis votre espace "Mes Chantiers".`,
          expediteurId: session.user.id,
          destinataireId: projet.clientId,
        },
      });
    }
  } catch (e) {
    return { message: "Erreur base de données." };
  }

  revalidatePath(`/admin/projets/${projetId}`);
  return { message: "Rapport créé avec succès." };
}

export async function updateMateriauStatut(
  materiauId: string,
  projetId: string,
  statut: StatutMateriau,
) {
  await checkAdmin();
  try {
    await prisma.materiauChantier.update({
      where: { id: materiauId },
      data: { statut },
    });
    revalidatePath(`/admin/projets/${projetId}`);
    return { success: true };
  } catch (e) {
    return { success: false, message: "Erreur lors de la mise à jour." };
  }
}

export async function updateProjetAvancement(
  projetId: string,
  formData: FormData,
) {
  await checkAdmin();
  const avancement = formData.get("avancement");
  const pct = Number(avancement);

  if (isNaN(pct) || pct < 0 || pct > 100) {
    return { message: "Pourcentage invalide." };
  }

  try {
    await prisma.projetConstruction.update({
      where: { id: projetId },
      data: { avancementPct: pct },
    });
    revalidatePath(`/admin/projets/${projetId}`);
    return { success: true };
  } catch (e) {
    return { success: false, message: "Erreur lors de la mise à jour." };
  }
}
