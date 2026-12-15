import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { associationMemberships, associations, shops } from "@/db/schema";
import { outstandingTotal } from "@/lib/domain";
import { errorResponse, HttpError, parseJson } from "@/lib/server/errors";
import { getLedgerSnapshot } from "@/lib/server/ledger";
import { requireShopId } from "@/lib/server/session";
import { createAssociationSchema, joinAssociationSchema } from "@/lib/server/validation";

export const runtime = "nodejs";

export async function GET() {
  try {
    const shopId = await requireShopId();
    const db = getDb();
    const [membership] = await db.select({
      associationId: associations.id,
      name: associations.name,
      role: associationMemberships.role,
      inviteCode: associations.inviteCode,
    }).from(associationMemberships)
      .innerJoin(associations, eq(associations.id, associationMemberships.associationId))
      .where(eq(associationMemberships.shopId, shopId)).limit(1);
    if (!membership) return NextResponse.json({ association: null, shops: [] });

    const memberShops = await db.select({
      id: shops.id,
      shopName: shops.shopName,
      ownerName: shops.ownerName,
      language: shops.language,
    }).from(associationMemberships)
      .innerJoin(shops, eq(shops.id, associationMemberships.shopId))
      .where(eq(associationMemberships.associationId, membership.associationId));
    const overview = await Promise.all(memberShops.map(async (shop) => {
      const snapshot = await getLedgerSnapshot(shop.id);
      return { ...shop, customerCount: snapshot.customers.length, owingKobo: outstandingTotal(snapshot) };
    }));

    return NextResponse.json({
      association: { ...membership, inviteCode: membership.role === "chair" ? membership.inviteCode : null },
      shops: overview,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const shopId = await requireShopId();
    const body = await parseJson(request, createAssociationSchema);
    const db = getDb();
    const [membership] = await db.select({ id: associationMemberships.id }).from(associationMemberships)
      .where(eq(associationMemberships.shopId, shopId)).limit(1);
    if (membership) throw new HttpError(409, "This shop book already belongs to a market group.", "ASSOCIATION_EXISTS");

    const association = await db.transaction(async (tx) => {
      const [created] = await tx.insert(associations).values({
        name: body.name,
        inviteCode: nanoid(10).toUpperCase(),
        createdByShopId: shopId,
      }).returning();
      await tx.insert(associationMemberships).values({ associationId: created.id, shopId, role: "chair" });
      return created;
    });
    return NextResponse.json({ association }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(request: Request) {
  try {
    const shopId = await requireShopId();
    const body = await parseJson(request, joinAssociationSchema);
    const db = getDb();
    const [membership] = await db.select({ id: associationMemberships.id }).from(associationMemberships)
      .where(eq(associationMemberships.shopId, shopId)).limit(1);
    if (membership) throw new HttpError(409, "This shop book already belongs to a market group.", "ASSOCIATION_EXISTS");
    const [association] = await db.select({ id: associations.id }).from(associations)
      .where(eq(associations.inviteCode, body.inviteCode)).limit(1);
    if (!association) throw new HttpError(404, "That invite code no work. Check am with the group chairperson.", "INVITE_NOT_FOUND");
    await db.insert(associationMemberships).values({ associationId: association.id, shopId, role: "member" });
    return NextResponse.json({ joined: true }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
