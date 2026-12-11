import { NextResponse } from "next/server";
import type { TaxonomyResponse } from "@/server/api-types";
import { LICENCES } from "@/server/licences";
import { AUDIENCES, CATEGORIES } from "@/server/taxonomy";

/** The fixed taxonomy and licence reference — public, static data. */
export function GET() {
  const body: TaxonomyResponse = {
    categories: CATEGORIES.map((category) => ({
      slug: category.slug,
      name: category.name,
      description: category.description,
      subcategories: category.subcategories.map(({ slug, name }) => ({ slug, name })),
    })),
    audiences: AUDIENCES.map(({ slug, name }) => ({ slug, name })),
    licences: LICENCES.map(({ spdx, name, commercialUse, shareChanges, attributionRequired }) => ({
      spdx,
      name,
      commercialUse,
      shareChanges,
      attributionRequired,
    })),
  };
  return NextResponse.json(body);
}
