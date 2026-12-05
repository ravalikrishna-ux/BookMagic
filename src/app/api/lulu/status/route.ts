import { NextResponse } from "next/server";
import { LULU_BINDINGS, LULU_TRIMS } from "@/lib/lulu";
import { getLuluEnvStatus } from "@/lib/luluApiServer";

export async function GET() {
  const env = getLuluEnvStatus();
  return NextResponse.json({
    configured: env.configured,
    sandbox: env.sandbox,
    trims: LULU_TRIMS.length,
    bindings: LULU_BINDINGS.map((b) => ({
      id: b.id,
      label: b.label,
      minPages: b.minPages,
      maxPages: b.maxPages,
      pageMultiple: b.pageMultiple,
    })),
  });
}
