"use server";

import { sql } from "@/lib/db";
import { isCurrentUserAdmin } from "@/lib/auth";
import { productVersion } from "@/lib/product-version";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sendProductStatusEmail } from "@/lib/email";

export async function updateProductStatus(
  productId: number,
  status: 'approved' | 'rejected' | 'pending',
  reviewedVersion: string,
) {
  if (!(await isCurrentUserAdmin())) {
    throw new Error("Unauthorized");
  }

  const [data] = await sql`
    UPDATE products p
    SET status = ${status}
    FROM users u
    WHERE p.id = ${productId} AND u.id = p.seller_id AND ${productVersion()} = ${reviewedVersion}
    RETURNING p.name, u.email
  `;

  // The seller edited it since the list was loaded: reload so it is reviewed again
  if (!data) {
    revalidatePath("/admin");
    return;
  }

  // Send notification if it's an approval or rejection
  if (data.email && (status === 'approved' || status === 'rejected')) {
    await sendProductStatusEmail(data.email, data.name, status);
  }

  revalidatePath("/admin");
  revalidatePath("/");
  revalidatePath("/products");
}

export async function deleteProductAdmin(productId: number) {
    if (!(await isCurrentUserAdmin())) {
      throw new Error("Unauthorized");
    }
  
    await sql`
      DELETE FROM products
      WHERE id = ${productId}
    `;
  
    revalidatePath("/admin");
    revalidatePath("/");
    revalidatePath("/products");
  }
