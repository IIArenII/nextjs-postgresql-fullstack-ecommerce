import { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { formatCurrencyUSD, getFinalPrice } from "@/lib/format";
import { ProductCard } from "@/components/ProductCard";
import { Tag } from "lucide-react";
import { ProductPurchaseSection } from "@/components/ProductPurchaseSection";
import { getSession, isCurrentUserAdmin } from "@/lib/auth";
import { FavoriteButton } from "@/components/FavoriteButton";

/** Products awaiting review or rejected are visible only to their seller and the admin. */
async function canSeeUnapproved(sellerId: string | null): Promise<boolean> {
  const session = await getSession();
  if (!session) return false;
  return session.userId === sellerId || (await isCurrentUserAdmin());
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const productId = Number(id);
  if (!Number.isInteger(productId)) return { title: "Product Not Found" };

  const products = await sql<{ name: string; description: string; image_url?: string; status: string; seller_id: string | null }[]>`
    SELECT name, description, image_url, status, seller_id
    FROM products
    WHERE id = ${productId}
    LIMIT 1
  `;
  const product = products[0];

  if (!product || (product.status !== "approved" && !(await canSeeUnapproved(product.seller_id)))) {
    return { title: "Product Not Found" };
  }

  const description = product.description.length > 160 
    ? product.description.substring(0, 157) + "..." 
    : product.description;

  return {
    title: product.name,
    description: description,
    openGraph: {
      title: product.name,
      description: description,
      images: product.image_url ? [product.image_url] : [],
    },
    twitter: {
      card: "summary_large_image",
      title: product.name,
      description: description,
      images: product.image_url ? [product.image_url] : [],
    },
  };
}

type Product = {
  id: number;
  name: string;
  description: string;
  price: unknown;
  category: string;
  stock_num?: number;
  discount_percent?: number;
  is_favorited?: boolean;
  image_url?: string;
};

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const productId = Number(id);
  if (!Number.isInteger(productId)) notFound();

  const session = await getSession();
  const userId = session?.userId ?? '00000000-0000-0000-0000-000000000000';

  const products = await sql<(Product & { status: string; seller_id: string | null })[]>`
    SELECT id, name, description, price, category, stock_num, discount_percent, image_url, status, seller_id,
      EXISTS(SELECT 1 FROM favorite_products WHERE product_id = products.id AND user_id = ${userId}::uuid) AS is_favorited
    FROM products
    WHERE id = ${productId}
    LIMIT 1
  `;
  const product = products[0];
  if (!product || (product.status !== "approved" && !(await canSeeUnapproved(product.seller_id)))) notFound();

  const related = await sql<Product[]>`
    SELECT id, name, description, price, category, stock_num, discount_percent, image_url,
      EXISTS(SELECT 1 FROM favorite_products WHERE product_id = products.id AND user_id = ${userId}::uuid) AS is_favorited
    FROM products
    WHERE category = ${product.category} AND id <> ${product.id} AND status = 'approved'
    ORDER BY name ASC
    LIMIT 3
  `;

  return (
    <AppShell
      title={product.name}
      subtitle={
        <span className="inline-flex flex-wrap items-center gap-2">
          <Link
            href="/products"
            className="font-medium text-slate-700 hover:text-slate-900 dark:text-slate-200 dark:hover:text-white"
          >
            Products
          </Link>
          <span className="text-slate-400">/</span>
          <Link
            href={`/categories/${encodeURIComponent(product.category)}`}
            className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-sm font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-950/60"
          >
            <Tag className="h-4 w-4" />
            {product.category}
          </Link>
        </span>
      }
    >
      <div className="grid gap-8 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <div className="relative aspect-4/3 overflow-hidden rounded-2xl border border-slate-200 bg-linear-to-br from-slate-100 to-white shadow-sm dark:border-slate-800 dark:from-slate-900 dark:to-slate-950">
            <div className="absolute top-4 right-4 z-10">
              <FavoriteButton 
                productId={product.id} 
                isFavorited={product.is_favorited} 
                size={24}
                className="p-3" 
              />
            </div>
            {product.image_url ? (
              <img
                src={product.image_url}
                alt={product.name}
                className="h-full w-full object-contain"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <div className="text-center">
                  <div className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                    No image available
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    The seller has not uploaded a photo for this product yet.
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-sm font-medium text-slate-500 dark:text-slate-400">
                  Price
                </div>
                <div className="mt-1 text-3xl font-bold tracking-tight text-slate-900 dark:text-white flex items-end gap-3">
                  {product.discount_percent && product.discount_percent > 0 ? (
                    <>
                      <span className="text-red-600 dark:text-red-400">
                        {formatCurrencyUSD(getFinalPrice(product.price, product.discount_percent))}
                      </span>
                      <span className="text-lg text-slate-400 line-through pb-1 font-medium">
                        {formatCurrencyUSD(product.price)}
                      </span>
                      <span className="text-sm bg-red-100 text-red-700 px-2 py-0.5 rounded-lg mb-2 inline-block font-bold dark:bg-red-950/30 dark:text-red-300">
                        -{product.discount_percent}%
                      </span>
                    </>
                  ) : (
                    formatCurrencyUSD(product.price)
                  )}
                  {product.stock_num !== undefined && (
                    <span className="text-sm font-medium pb-1 ml-1">
                      {product.stock_num > 0 ? (
                        <span className="text-emerald-600 dark:text-emerald-400">({product.stock_num} in stock)</span>
                      ) : (
                        <span className="text-red-500 font-bold dark:text-red-400">Sold Out</span>
                      )}
                    </span>
                  )}
                </div>
              </div>
              
              {(!session || session.role === "Buyer") && (
                <div className="mt-4 w-full">
                  <ProductPurchaseSection 
                    product={{
                      id: product.id,
                      name: product.name,
                      price: getFinalPrice(product.price, product.discount_percent),
                      stock_num: product.stock_num ?? 0
                    }} 
                    isAuthenticated={!!session} 
                  />
                </div>
              )}
            </div>
            <div className="mt-6 border-t border-slate-100 pt-5 text-sm leading-relaxed text-slate-700 dark:border-slate-900 dark:text-slate-200">
              {product.description}
            </div>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <div className="mt-14">
          <div className="mb-5 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                Related in {product.category}
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                A few more items from the same category.
              </p>
            </div>
            <Link
              href={`/categories/${encodeURIComponent(product.category)}`}
              className="text-sm font-semibold text-blue-700 hover:text-blue-800 dark:text-blue-300 dark:hover:text-blue-200"
            >
              View category
            </Link>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </div>
      )}
    </AppShell>
  );
}

