type Table<Row> = {
  Row: Row;
  Insert: Partial<Row>;
  Update: Partial<Row>;
  Relationships: [];
};

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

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
      vendor_applications: Table<{
        id: string;
        applicant_user_id: string;
        business_name: string;
        business_description: string;
        business_type: string;
        business_location: string;
        contact_person_name: string;
        contact_email: string;
        contact_phone: string;
        website_url: string | null;
        status: 'pending' | 'approved' | 'rejected';
        submitted_at: string;
        reviewed_at: string | null;
        reviewer_user_id: string | null;
        rejection_reason: string | null;
        vendor_id: string | null;
        created_at: string;
        updated_at: string;
      }>;
      vendor_memberships: Table<{
        id: string;
        vendor_id: string;
        user_id: string;
        role: 'owner' | 'manager' | 'staff';
        status: 'active' | 'suspended' | 'revoked';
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
        image_storage_path: string | null;
        reviewer_user_id: string | null;
        reviewed_at: string | null;
        rejection_reason: string | null;
        status: 'draft' | 'pending_review' | 'published' | 'rejected' | 'archived';
        created_at: string;
        updated_at: string;
      }>;
      vendor_product_submissions: Table<{
        id: string;
        vendor_id: string;
        product_id: string;
        submission_type: 'initial' | 'change';
        submitted_by: string;
        proposed_name: string;
        proposed_description: string;
        proposed_image_storage_path: string;
        proposed_tags: string[];
        proposed_category_ids: string[];
        proposed_purpose_ids: string[];
        status: 'pending' | 'approved' | 'rejected' | 'withdrawn';
        submitted_at: string;
        reviewed_at: string | null;
        reviewer_user_id: string | null;
        rejection_reason: string | null;
        withdrawn_at: string | null;
        withdrawn_by: string | null;
        created_at: string;
        updated_at: string;
      }>;
      vendor_product_price_history: Table<{
        id: string;
        vendor_id: string;
        product_id: string;
        changed_by: string;
        old_price: number;
        old_original_price: number;
        new_price: number;
        new_original_price: number;
        changed_at: string;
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
      customer_orders: Table<{
        id: string;
        order_number: string;
        user_id: string;
        idempotency_key: string;
        source_address_id: string | null;
        status: 'placed' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
        payment_status: 'not_started' | 'pending' | 'paid' | 'failed' | 'refunded';
        currency_code: string;
        subtotal: number;
        shipping_amount: number;
        discount_amount: number;
        total_amount: number;
        shipping_recipient_name: string;
        shipping_phone: string;
        shipping_address_line1: string;
        shipping_address_line2: string | null;
        shipping_landmark: string | null;
        shipping_city: string;
        shipping_state: string;
        shipping_postal_code: string;
        shipping_country: string;
        request_fingerprint: Json;
        created_at: string;
        updated_at: string;
      }>;
      customer_order_items: Table<{
        id: string;
        order_id: string;
        product_id: string | null;
        vendor_id: string | null;
        product_name_snapshot: string;
        unit_price: number;
        quantity: number;
        line_total: number;
        created_at: string;
      }>;
      vendor_order_fulfillments: Table<{
        order_id: string;
        vendor_id: string;
        status: 'pending' | 'processing' | 'shipped' | 'delivered';
        updated_by: string | null;
        created_at: string;
        updated_at: string;
        processing_at: string | null;
        shipped_at: string | null;
        delivered_at: string | null;
      }>;
      wishlist_items: Table<{
        id: string;
        user_id: string;
        product_id: string;
        created_at: string;
      }>;
    };
    Views: { [_ in never]: never };
    Functions: {
      preview_checkout: {
        Args: { p_address_id: string };
        Returns: Json;
      };
      place_order: {
        Args: {
          p_address_id: string;
          p_idempotency_key: string;
          p_quote_fingerprint: Json;
        };
        Returns: Json;
      };
      approve_vendor_application: {
        Args: {
          p_application_id: string;
          p_vendor_image_url: string;
        };
        Returns: string;
      };
      reject_vendor_application: {
        Args: {
          p_application_id: string;
          p_rejection_reason: string;
        };
        Returns: string;
      };
      vendor_membership_has_role: {
        Args: {
          p_vendor_id: string;
          p_allowed_roles: string[];
        };
        Returns: boolean;
      };
      vendor_product_membership_has_role: {
        Args: {
          p_product_id: string;
          p_allowed_roles: string[];
        };
        Returns: boolean;
      };
      vendor_product_image_write_allowed: {
        Args: { p_object_name: string };
        Returns: boolean;
      };
      vendor_product_image_read_allowed: {
        Args: { p_object_name: string };
        Returns: boolean;
      };
      vendor_product_image_delete_allowed: {
        Args: { p_object_name: string };
        Returns: boolean;
      };
      vendor_create_product_draft: {
        Args: {
          p_vendor_id: string;
          p_name: string;
          p_description: string;
          p_price: number;
          p_original_price: number;
          p_tags: string[];
          p_stock_quantity: number | null;
          p_in_stock: boolean;
          p_category_ids: string[];
          p_purpose_ids: string[];
        };
        Returns: string;
      };
      vendor_save_product_draft: {
        Args: {
          p_vendor_id: string;
          p_product_id: string;
          p_name: string;
          p_description: string;
          p_image_storage_path: string | null;
          p_tags: string[];
          p_price: number;
          p_original_price: number;
          p_stock_quantity: number | null;
          p_in_stock: boolean;
          p_category_ids: string[];
          p_purpose_ids: string[];
        };
        Returns: string;
      };
      vendor_update_product_price: {
        Args: {
          p_vendor_id: string;
          p_product_id: string;
          p_price: number;
          p_original_price: number;
        };
        Returns: string;
      };
      vendor_update_product_stock: {
        Args: {
          p_vendor_id: string;
          p_product_id: string;
          p_stock_quantity: number | null;
          p_in_stock: boolean;
        };
        Returns: string;
      };
      vendor_submit_product: {
        Args: {
          p_vendor_id: string;
          p_product_id: string;
        };
        Returns: string;
      };
      vendor_submit_product_changes: {
        Args: {
          p_vendor_id: string;
          p_product_id: string;
          p_name: string;
          p_description: string;
          p_image_storage_path: string;
          p_tags: string[];
          p_category_ids: string[];
          p_purpose_ids: string[];
        };
        Returns: string;
      };
      vendor_archive_product: {
        Args: {
          p_vendor_id: string;
          p_product_id: string;
        };
        Returns: string;
      };
      vendor_review_product_submission: {
        Args: {
          p_submission_id: string;
          p_decision: 'approved' | 'rejected';
          p_rejection_reason?: string | null;
        };
        Returns: string;
      };
      get_vendor_fulfillment_orders: {
        Args: { p_vendor_id: string };
        Returns: {
          order_id: string;
          order_number: string;
          ordered_at: string;
          fulfillment_status: 'pending' | 'processing' | 'shipped' | 'delivered';
          recipient_name: string;
          recipient_phone: string;
          address_line1: string;
          address_line2: string | null;
          landmark: string | null;
          city: string;
          state: string;
          postal_code: string;
          country: string;
          items: Json;
        }[];
      };
      update_vendor_fulfillment_status: {
        Args: {
          p_vendor_id: string;
          p_order_id: string;
          p_new_status: 'processing' | 'shipped' | 'delivered';
        };
        Returns: string;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

export type TableRow<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row'];
