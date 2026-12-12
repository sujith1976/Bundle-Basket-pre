type Table<Row> = {
  Row: Row;
  Insert: Partial<Row>;
  Update: Partial<Row>;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      categories: Table<{
        id: string;
        slug: string;
        name: string;
        description: string;
        image_url: string;
        sort_order: number;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      purposes: Table<{
        id: string;
        slug: string;
        name: string;
        description: string;
        image_url: string;
        accent: string;
        sort_order: number;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      vendors: Table<{
        id: string;
        slug: string;
        name: string;
        tagline: string;
        location: string;
        rating: number;
        product_count: number;
        image_url: string;
        status: 'pending' | 'approved' | 'suspended';
        created_at: string;
        updated_at: string;
      }>;
      products: Table<{
        id: string;
        slug: string;
        vendor_id: string;
        name: string;
        description: string;
        price: number;
        original_price: number;
        currency_code: string;
        rating: number;
        review_count: number;
        image_url: string;
        tags: string[];
        trending: boolean;
        best_seller: boolean;
        weekly_essential: boolean;
        festival: boolean;
        in_stock: boolean;
        stock_quantity: number | null;
        status: 'draft' | 'published';
        created_at: string;
        updated_at: string;
      }>;
      product_categories: Table<{
        id: string;
        product_id: string;
        category_id: string;
        created_at: string;
        updated_at: string;
      }>;
      product_purposes: Table<{
        id: string;
        product_id: string;
        purpose_id: string;
        created_at: string;
        updated_at: string;
      }>;
      smart_baskets: Table<{
        id: string;
        slug: string;
        name: string;
        description: string;
        purpose_id: string;
        image_url: string;
        color: string;
        status: 'draft' | 'published';
        created_at: string;
        updated_at: string;
      }>;
      smart_basket_items: Table<{
        id: string;
        basket_id: string;
        product_id: string;
        quantity: number;
        position: number;
        created_at: string;
        updated_at: string;
      }>;
      cart_items: Table<{
        id: string;
        user_id: string;
        product_id: string;
        quantity: number;
        created_at: string;
        updated_at: string;
      }>;
      customer_addresses: Table<{
        id: string;
        user_id: string;
        label: string;
        recipient_name: string;
        phone: string;
        address_line1: string;
        address_line2: string | null;
        landmark: string | null;
        city: string;
        state: string;
        postal_code: string;
        country: string;
        is_default: boolean;
        created_at: string;
        updated_at: string;
      }>;
      wishlist_items: Table<{
        id: string;
        user_id: string;
        product_id: string;
        created_at: string;
      }>;
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

export type TableRow<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row'];
