import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { searchDrugs } from "@/lib/fda/openfda-client";
import { prisma } from "@/lib/db/prisma";

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q");
  if (!q) {
    return NextResponse.json({ error: "Query required" }, { status: 400 });
  }

  const results = await searchDrugs(q);

  await prisma.medicineSearch.create({
    data: { userId: session.user.id, query: q },
  }).catch(() => {});

  return NextResponse.json({ results });
}
