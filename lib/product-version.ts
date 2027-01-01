import { sql } from "@/lib/db";

/**
 * Fingerprint of what a moderator sees of a product (table alias `p`). An
 * approval carries it, so content edited after the review is not approved.
 */
export const productVersion = () => sql`
  md5(jsonb_build_array(p.name, p.price, p.description, p.category, p.discount_percent, p.image_url)::text)
`;
