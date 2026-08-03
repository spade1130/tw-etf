import { NextResponse } from "next/server";
import { getOverview } from "@/lib/data";

export const revalidate = 1800;

export async function GET() {
  try {
    const data = await getOverview();
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed" },
      { status: 500 },
    );
  }
}
