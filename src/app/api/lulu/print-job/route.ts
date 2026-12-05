import { NextRequest, NextResponse } from "next/server";
import { LuluPrintConfig, LuluShippingLevel, computeLuluSpecs } from "@/lib/lulu";
import { getLuluEnvStatus, luluApiFetch } from "@/lib/luluApiServer";

export const maxDuration = 30;

interface PrintJobRequestBody {
  title: string;
  contactEmail: string;
  config: LuluPrintConfig;
  storySceneCount: number;
  shippingLevel: LuluShippingLevel;
  interiorUrl: string;
  coverUrl: string;
  shippingAddress: {
    name: string;
    street1: string;
    city: string;
    stateCode?: string;
    postcode: string;
    countryCode: string;
    phoneNumber: string;
  };
}

export async function POST(req: NextRequest) {
  const env = getLuluEnvStatus();
  if (!env.configured) {
    return NextResponse.json(
      {
        error:
          "Lulu Print API is not configured yet. Add LULU_CLIENT_KEY and LULU_CLIENT_SECRET in Vercel Environment Variables (use LULU_USE_SANDBOX=true for test orders), or download the print-ready PDFs to upload directly in Lulu Direct.",
        code: "LULU_NOT_CONFIGURED",
      },
      { status: 401 }
    );
  }

  try {
    const body = (await req.json()) as PrintJobRequestBody;
    if (!body.interiorUrl?.startsWith("http") || !body.coverUrl?.startsWith("http")) {
      return NextResponse.json(
        {
          error:
            "Lulu Print API requires publicly accessible HTTPS URLs for interior.pdf and cover.pdf.",
        },
        { status: 400 }
      );
    }

    const specs = computeLuluSpecs(body.config, body.storySceneCount);

    const payload = {
      contact_email: body.contactEmail,
      external_id: `bookmagic-${Date.now()}`,
      line_items: [
        {
          external_id: `item-${Date.now()}`,
          printable_normalization: {
            cover: { source_url: body.coverUrl },
            interior: { source_url: body.interiorUrl },
            pod_package_id: specs.podPackageId,
          },
          quantity: Math.max(1, body.config.quantity),
          title: body.title.slice(0, 120),
        },
      ],
      shipping_address: {
        name: body.shippingAddress.name,
        street1: body.shippingAddress.street1,
        city: body.shippingAddress.city,
        state_code: body.shippingAddress.stateCode || "",
        postcode: body.shippingAddress.postcode,
        country_code: body.shippingAddress.countryCode || "US",
        phone_number: body.shippingAddress.phoneNumber,
      },
      shipping_level: body.shippingLevel || "MAIL",
    };

    const result = await luluApiFetch<{
      id: number;
      status?: { name?: string };
      estimated_shipping_dates?: { arrival_min?: string; arrival_max?: string };
    }>("/print-jobs/", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    return NextResponse.json({
      sandbox: result.sandbox,
      printJobId: result.data.id,
      status: result.data.status?.name || "CREATED",
      estimatedDates: result.data.estimated_shipping_dates || null,
      podPackageId: specs.podPackageId,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to submit Lulu Print-Job.";
    console.error("[BookMagic] /api/lulu/print-job error:", error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
