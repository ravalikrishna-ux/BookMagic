import { NextRequest, NextResponse } from "next/server";
import {
  LuluPrintConfig,
  LuluShippingLevel,
  LULU_SHIPPING_LEVELS,
  computeLuluSpecs,
} from "@/lib/lulu";
import { getLuluEnvStatus, luluApiFetch } from "@/lib/luluApiServer";

export const maxDuration = 30;

interface QuoteRequestBody {
  config: LuluPrintConfig;
  storySceneCount: number;
  shippingLevel: LuluShippingLevel;
  shippingAddress: {
    name?: string;
    street1: string;
    city: string;
    stateCode?: string;
    postcode: string;
    countryCode: string;
    phoneNumber?: string;
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as QuoteRequestBody;
    const specs = computeLuluSpecs(body.config, body.storySceneCount);
    const shippingMeta =
      LULU_SHIPPING_LEVELS.find((s) => s.id === body.shippingLevel) ||
      LULU_SHIPPING_LEVELS[0];

    const env = getLuluEnvStatus();
    if (!env.configured) {
      const subtotal = Number(
        (specs.estimatedUnitCostUsd * Math.max(1, body.config.quantity)).toFixed(
          2
        )
      );
      const total = Number((subtotal + shippingMeta.estCostUsd).toFixed(2));
      return NextResponse.json({
        mode: "estimate",
        sandbox: env.sandbox,
        specs,
        quote: {
          currency: "USD",
          lineItemCost: subtotal.toFixed(2),
          shippingCost: shippingMeta.estCostUsd.toFixed(2),
          taxCost: "0.00",
          totalCost: total.toFixed(2),
          note: "Estimated Lulu print & shipping cost. Add LULU_CLIENT_KEY and LULU_CLIENT_SECRET in Vercel to fetch exact live Lulu API quotes and cover dimensions.",
        },
        coverDimensions: {
          widthIn: specs.coverWidthIn,
          heightIn: specs.coverHeightIn,
          source: "formula",
        },
      });
    }

    // Live Lulu Print API: Cost Calculation + Exact Cover Dimensions in parallel
    const [costRes, coverDimRes] = await Promise.allSettled([
      luluApiFetch<{
        currency?: string;
        total_cost_excl_tax?: string;
        total_cost_incl_tax?: string;
        total_tax?: string;
        shipping_cost?: { total_cost_excl_tax?: string };
        line_item_costs?: Array<{ total_cost_excl_tax?: string }>;
      }>("/print-job-cost-calculations/", {
        method: "POST",
        body: JSON.stringify({
          line_items: [
            {
              page_count: specs.finalPageCount,
              pod_package_id: specs.podPackageId,
              quantity: Math.max(1, body.config.quantity),
            },
          ],
          shipping_address: {
            city: body.shippingAddress.city || "Seattle",
            country_code: body.shippingAddress.countryCode || "US",
            postcode: body.shippingAddress.postcode || "98101",
            state_code: body.shippingAddress.stateCode || "WA",
            street1: body.shippingAddress.street1 || "123 Main St",
            phone_number: body.shippingAddress.phoneNumber || "+1 206 555 0100",
          },
          shipping_option: body.shippingLevel || "MAIL",
        }),
      }),
      luluApiFetch<{
        width?: string;
        height?: string;
        unit?: string;
      }>("/cover-dimensions/", {
        method: "POST",
        body: JSON.stringify({
          pod_package_id: specs.podPackageId,
          interior_page_count: specs.finalPageCount,
          unit: "inch",
        }),
      }),
    ]);

    if (costRes.status === "rejected") {
      throw costRes.reason;
    }

    const costData = costRes.value.data;
    const liveCoverDims =
      coverDimRes.status === "fulfilled" &&
      coverDimRes.value.data.width &&
      coverDimRes.value.data.height
        ? {
            widthIn: Number(coverDimRes.value.data.width),
            heightIn: Number(coverDimRes.value.data.height),
            source: "lulu_api",
          }
        : {
            widthIn: specs.coverWidthIn,
            heightIn: specs.coverHeightIn,
            source: "formula",
          };

    return NextResponse.json({
      mode: "live",
      sandbox: costRes.value.sandbox,
      specs,
      quote: {
        currency: costData.currency || "USD",
        lineItemCost:
          costData.line_item_costs?.[0]?.total_cost_excl_tax ||
          costData.total_cost_excl_tax ||
          "0.00",
        shippingCost: costData.shipping_cost?.total_cost_excl_tax || "0.00",
        taxCost: costData.total_tax || "0.00",
        totalCost:
          costData.total_cost_incl_tax ||
          costData.total_cost_excl_tax ||
          "0.00",
      },
      coverDimensions: liveCoverDims,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to calculate Lulu quote.";
    console.error("[BookMagic] /api/lulu/quote error:", error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
