import { Cog, Droplets, Filter, Shirt, Wind, type LucideIcon } from 'lucide-react';
import type { Product, ProductCategory } from './types';

/** Icon and colour for each product category, shared by the inventory, the sale dialog and the dashboards. */
export const CAT: Record<ProductCategory, { icon: LucideIcon; color: string; plural: string }> = {
  Machine: { icon: Wind, color: '#f5c05a', plural: 'Machines' },
  Iron: { icon: Shirt, color: '#f48fb1', plural: 'Irons' },
  Accessory: { icon: Filter, color: '#b79cff', plural: 'Accessories' },
  Consumable: { icon: Droplets, color: '#4fd8e8', plural: 'Consumables' },
  'Spare part': { icon: Cog, color: '#7aa7ff', plural: 'Spare parts' },
};

export function CatIcon({ category, size = 18 }: { category: ProductCategory; size?: number }) {
  const Icon = CAT[category].icon;
  return <Icon size={size} />;
}

/** How full the shelf is, relative to a comfortable level of three times the reorder point. */
export const stockFill = (p: Pick<Product, 'stock' | 'reorderLevel'>) => Math.min(100, Math.round((p.stock / Math.max(1, p.reorderLevel * 3, p.stock)) * 100));
