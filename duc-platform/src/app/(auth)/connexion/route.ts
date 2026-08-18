import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { prisma } from "@/lib/prisma";
import { supabaseAdmin } from "@/lib/supabase-admin";
import PDFDocument from "pdfkit";

async function fetchImage(url: string) {
  const { data, error } = await supabaseAdmin.storage
    .from("duc-photos-chantier")
    .download(url);
  if (error) {
    console.error(`Erreur de téléchargement de l'image ${url}:`, error);
    return null;
  }
  return Buffer.from(await data.arrayBuffer());
}

export async function GET(
  req: Request,
  { params }: { params: { rapportId: string } },
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return new NextResponse("Non autorisé", { status: 401 });
  }

  const rapport = await prisma.rapportChantier.findUnique({
    where: { id: params.rapportId },
    include: {
      projet: {
        include: { client: true },
      },
    },
  });

  if (!rapport) {
    return new NextResponse("Rapport non trouvé", { status: 404 });
  }

  // Sécurité : l'utilisateur doit être le client du projet ou un admin
  if (
    rapport.projet.clientId !== session.user.id &&
    session.user.role !== "ADMIN"
  ) {
    return new NextResponse("Accès refusé", { status: 403 });
  }

  // Génération du PDF en mémoire
  const pdfBuffer = await new Promise<Buffer>(async (resolve) => {
    const doc = new PDFDocument({ size: "A4", margin: 50 });
    const buffers: Buffer[] = [];
    doc.on("data", buffers.push.bind(buffers));
    doc.on("end", () => resolve(Buffer.concat(buffers)));

    // Enregistrement des polices personnalisées (suppose que les fichiers .ttf sont dans /public/fonts)
    doc.registerFont(
      "Display-Bold",
      "public/fonts/BigShouldersDisplay-Bold.ttf",
    );
    doc.registerFont("Body-Regular", "public/fonts/IBMPlexSans-Regular.ttf");
    doc.registerFont("Body-Bold", "public/fonts/IBMPlexSans-Bold.ttf");

    // Définition des couleurs de la charte
    const navyColor = "#0F172A";
    const amberColor = "#F59E0B";

    // En-tête
    doc
      .fontSize(24)
      .font("Display-Bold")
      .fillColor(navyColor)
      .text("DUC.", { align: "left" });
    doc
      .fontSize(10)
      .font("Body-Regular")
      .text("Génie Civil & Promotion Immobilière", { align: "left" });
    doc.moveDown(2);

    // Titre du document
    doc
      .fontSize(18)
      .font("Display-Bold")
      .text("Rapport de Chantier", { align: "center" });
    doc.moveDown();

    // Informations
    doc
      .fontSize(12)
      .font("Body-Bold")
      .text("Projet: ", { continued: true })
      .font("Body-Regular")
      .text(rapport.projet.nom);
    doc
      .font("Body-Bold")
      .text("Client: ", { continued: true })
      .font("Body-Regular")
      .text(`${rapport.projet.client.prenom} ${rapport.projet.client.nom}`);
    doc
      .font("Body-Bold")
      .text("Date de visite: ", { continued: true })
      .font("Body-Regular")
      .text(rapport.dateVisite.toLocaleDateString("fr-FR"));
    doc.moveDown(2);

    // Contenu
    doc.fontSize(14).font("Display-Bold").text("Observations de l'ingénieur");
    doc.rect(doc.x, doc.y, 500, 1).fill(amberColor); // Ligne ambre
    doc.moveDown();
    doc
      .fontSize(11)
      .font("Body-Regular")
      .text(rapport.contenu, { align: "justify" });
    doc.moveDown(2);

    // Photos
    if (rapport.photosUrl.length > 0) {
      doc
        .addPage()
        .fontSize(14)
        .font("Display-Bold")
        .text("Photos du chantier");
      doc.rect(doc.x, doc.y, 500, 1).fill(amberColor);
      doc.moveDown();

      for (const photoUrl of rapport.photosUrl) {
        const imageBuffer = await fetchImage(photoUrl);
        if (imageBuffer) {
          doc.image(imageBuffer, {
            fit: [500, 400],
            align: "center",
            valign: "center",
          });
          doc.moveDown();
        }
      }
    }

    doc.end();
  });

  return new Response(pdfBuffer, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Rapport_DUC_${rapport.id.substring(0, 8)}.pdf"`,
    },
  });
}
