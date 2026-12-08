export interface ApiErrorDetail {
  location?: (string | number)[]
  message: string
  type?: string
}

export interface ApiErrorEnvelope {
  error: {
    code: string
    message: string
    details?: ApiErrorDetail[]
    request_id?: string | null
  }
}

export interface TokenResponse {
  access_token: string
  refresh_token: string
  token_type: string
  expires_in: number
}

export interface UserResponse {
  id: string
  email: string
  full_name: string | null
  phone: string | null
  created_at: string
}

export type OrganizationType = 'business' | 'enterprise' | 'individual'
export type OrganizationRole = 'owner' | 'admin' | 'member' | 'merchant_staff' | 'enterprise_user'

export interface OrganizationResponse {
  id: string
  name: string
  organization_type: OrganizationType | string
  role: OrganizationRole | string
  created_at: string
}

export interface OrganizationMemberResponse {
  user_id: string
  email: string
  role: OrganizationRole | string
  created_at: string
}

export interface CustomerAddressResponse {
  id: string
  label: string
  recipient_name: string
  recipient_phone: string
  address_line1: string
  address_line2: string | null
  city: string
  state: string
  postal_code: string | null
  country_code: string
  delivery_instructions: string | null
  is_default: boolean
  created_at: string
  updated_at: string
}

export interface CustomerAddressInput {
  label: string
  recipient_name: string
  recipient_phone: string
  address_line1: string
  address_line2?: string | null
  city: string
  state: string
  postal_code?: string | null
  country_code: string
  delivery_instructions?: string | null
  is_default?: boolean
}

export interface CustomerDashboardResponse {
  order_count: number
  orders_by_status: Record<string, number>
  saved_address_count: number
}

export interface VerificationTermsResponse {
  configured: boolean
  terms_version: string | null
  terms_url: string | null
  privacy_policy_version: string | null
  privacy_policy_url: string | null
  accepted_current_versions: boolean
  accepted_at: string | null
}

export type IdentityDocType = 'national_id' | 'passport' | 'drivers_license' | 'voters_card'

export interface IdentitySubmissionResponse {
  id: string
  user_id: string
  document_type: IdentityDocType | string
  status: 'pending' | 'approved' | 'rejected' | string
  created_at: string
}

export interface PricingRuleResponse {
  id: string
  origin_zone: string
  destination_zone: string
  delivery_tier: string
  currency: string
  base_fare_minor: number
  per_kg_minor: number
  enabled: boolean
}

export interface QuoteResponse {
  quote_id: string
  origin_zone: string
  destination_zone: string
  delivery_tier: string
  package_weight_kg: string | number
  amount_minor: number
  currency: string
  expires_at: string
}

export interface ShipmentEventResponse {
  status: string
  note: string | null
  created_at: string
}

export interface ShipmentResponse {
  id: string
  tracking_number: string
  waybill_number: string
  qr_verification_code: string
  status: string
  amount_minor: number
  currency: string
  created_at: string
  events: ShipmentEventResponse[]
}

export interface PublicTrackingResponse {
  tracking_number: string
  status: string
  timeline: ShipmentEventResponse[]
}

export interface WaybillVerificationResponse {
  valid: boolean
  waybill_number: string
  tracking_number: string
  status: string
}

export interface BulkShipmentRowResult {
  row: number
  status: 'created' | 'failed'
  shipment_id?: string
  tracking_number?: string
  code?: string
  message?: string
}

export interface BulkShipmentResponse {
  total_rows: number
  created: number
  failed: number
  results: BulkShipmentRowResult[]
}

export interface RouteResponse {
  distance_meters: number
  duration_seconds: number
}

export interface CategoryResponse {
  id: string
  slug: string
  name: string
}

export interface ProductResponse {
  id: string
  organization_id: string
  category_id: string
  title: string
  description: string
  price_minor: number
  currency: string
  weight_kg: string | number | null
  length_cm: string | number | null
  width_cm: string | number | null
  height_cm: string | number | null
  stock_quantity: number
  published: boolean
  created_at: string
}

export interface StoreProfileResponse {
  organization_id: string
  storefront_slug: string
  description: string
  support_email: string | null
  support_phone: string | null
  website_url: string | null
  logo_url: string | null
  updated_at: string
}

export interface PublicStorefrontResponse {
  organization_name: string
  storefront_slug: string
  description: string
  support_email: string | null
  support_phone: string | null
  website_url: string | null
  logo_url: string | null
  products: ProductResponse[]
}

export interface MerchantDashboardResponse {
  product_count: number
  published_product_count: number
  out_of_stock_product_count: number
  order_count: number
  orders_by_status: Record<string, number>
}

export interface InventoryMovementResponse {
  id: string
  product_id: string
  quantity_delta: number
  reason: string
  created_at: string
}

export interface CartItemResponse {
  product_id: string
  product_title: string
  quantity: number
  unit_price_minor: number
  currency: string
  available_stock: number
}

export interface CartResponse {
  items: CartItemResponse[]
}

export interface DeliveryAddressSnapshot {
  label: string
  recipient_name: string
  recipient_phone: string
  address_line1: string
  address_line2: string | null
  city: string
  state: string
  postal_code: string | null
  country_code: string
  delivery_instructions: string | null
}

export interface OrderItemResponse {
  product_id: string
  merchant_organization_id: string
  product_title: string
  quantity: number
  unit_price_minor: number
  currency: string
  line_total_minor: number
}

export interface OrderResponse {
  id: string
  status: string
  payment_status: string
  currency: string
  subtotal_minor: number
  delivery_address_id: string | null
  delivery_address_snapshot: DeliveryAddressSnapshot | null
  cancellation_reason: string | null
  cancelled_at: string | null
  created_at: string
  items: OrderItemResponse[]
}

export interface MerchantOrderResponse {
  id: string
  status: string
  payment_status: string
  currency: string
  merchant_subtotal_minor: number
  created_at: string
  fulfillment_status: string | null
  items: OrderItemResponse[]
}

export interface PaymentIntentResponse {
  payment_id: string
  provider: string
  reference: string
  checkout_url: string
  amount_minor: number
  currency: string
  status: string
}

export type AgentType = 'rider' | 'driver'
export type AgentStatus = 'pending' | 'active' | 'suspended'
export type AvailabilityStatus = 'online' | 'offline' | 'busy'
export type ProofMethod = 'otp' | 'photo' | 'signature'

export interface DeliveryAgentResponse {
  id: string
  user_id: string
  email: string
  full_name: string | null
  phone: string | null
  agent_type: AgentType | string
  status: AgentStatus | string
  availability_status: AvailabilityStatus | string
  created_at: string
}

export interface AssignmentResponse {
  id: string
  shipment_id: string
  tracking_number: string
  shipment_status: string
  origin_zone: string
  destination_zone: string
  pickup_address: string
  destination_address: string
  recipient_name: string
  recipient_phone: string
  delivery_agent_id: string
  agent_type: AgentType | string
  status: string
  is_current: boolean
  response_note: string | null
  assigned_at: string
  responded_at: string | null
}

export interface AgentDashboardResponse {
  agent: DeliveryAgentResponse
  current_assignment_count: number
  assignments: AssignmentResponse[]
}

export interface DeliveryOperationsDashboardResponse {
  agents_by_type_and_status: Record<string, number>
  agents_by_type_and_availability: Record<string, number>
  current_assignments_by_status: Record<string, number>
  shipments_by_status: Record<string, number>
}

export interface PlatformDashboardResponse {
  user_count: number
  organization_count: number
  product_count: number
  unpublished_product_count: number
  order_count: number
  orders_by_status: Record<string, number>
  shipment_count: number
  shipments_by_status: Record<string, number>
}

export interface AuditLogResponse {
  id: string
  actor_user_id: string | null
  organization_id: string | null
  action: string
  resource_type: string
  resource_id: string | null
  details: Record<string, unknown>
  created_at: string
}
