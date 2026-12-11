export interface Vendor {
  id: string;
  name: string;
  tagline: string;
  location: string;
  rating: number;
  productCount: number;
  image: string;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  originalPrice: number;
  rating: number;
  reviewCount: number;
  image: string;
  categoryId: string;
  purposeId: string;
  categoryIds?: string[];
  purposeIds?: string[];
  vendorId: string;
  tags: string[];
  trending?: boolean;
  bestSeller?: boolean;
  weeklyEssential?: boolean;
  festival?: boolean;
  inStock: boolean;
  stockQuantity?: number | null;
}

export interface BasketItem {
  productId: string;
  quantity: number;
}

export interface SmartBasket {
  id: string;
  name: string;
  description: string;
  purposeId: string;
  image: string;
  items: BasketItem[];
  color: string;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  image: string;
}

export interface Purpose {
  id: string;
  name: string;
  description: string;
  image: string;
  accent: string;
}

export type CartLine = BasketItem & { product: Product };
