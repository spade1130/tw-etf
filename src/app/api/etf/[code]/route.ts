import { NextResponse } from "next/server";
import { getEtfDetail } from "@/lib/data";

export const revalidate = 1800;

type Ctx = { params: Promise<{ code: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { code } = await ctx.params;
  try {
    const data = await getEtfDetail(code);
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed" },
      { status: 500 },
    );
  }
}
