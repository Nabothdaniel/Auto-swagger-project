export type ProductStatus = 'draft' | 'live';

export type OrderStatus = 'open' | 'shipped';

export enum Region {
  North = 'north',
  South = 'south',
}

export enum Priority {
  Low,
  High,
}

export type Sku = string & { readonly __brand: 'Sku' };

export type NumericId = number;

export interface Filter {
  term: string;
}

export interface ProductInput {
  name: string;
  price: number;
  status: ProductStatus;
}

export interface Product extends ProductInput {
  id: string;
  createdAt: Date;
}

export type ProductPatch = {
  name?: string;
  price?: number;
};
