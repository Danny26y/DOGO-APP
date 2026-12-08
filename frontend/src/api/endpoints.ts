import { apiDownloadBlob, apiRequest } from './client'
import type {
  AgentDashboardResponse,
  AgentType,
  AssignmentResponse,
  AuditLogResponse,
  BulkShipmentResponse,
  CartResponse,
  CategoryResponse,
  CustomerAddressInput,
  CustomerAddressResponse,
  CustomerDashboardResponse,
  DeliveryAgentResponse,
  DeliveryOperationsDashboardResponse,
  IdentityDocType,
  IdentitySubmissionResponse,
  InventoryMovementResponse,
  MerchantDashboardResponse,
  MerchantOrderResponse,
  OrderResponse,
  OrganizationMemberResponse,
  OrganizationResponse,
  OrganizationRole,
  OrganizationType,
  PaymentIntentResponse,
  PlatformDashboardResponse,
  PricingRuleResponse,
  ProductResponse,
  ProofMethod,
  PublicStorefrontResponse,
  PublicTrackingResponse,
  QuoteResponse,
  RouteResponse,
  ShipmentResponse,
  StoreProfileResponse,
  TokenResponse,
  UserResponse,
  VerificationTermsResponse,
  WaybillVerificationResponse,
} from '../types/api'

function qs(params: Record<string, string | number | boolean | undefined | null>): string {
  const search = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      search.set(k, String(v))
    }
  }
  const str = search.toString()
  return str ? `?${str}` : ''
}

export const healthApi = {
  live: () => apiRequest<{ status: string }>('/health/live', { auth: false }),
  ready: () => apiRequest<{ status: string }>('/health/ready', { auth: false }),
}

export const authApi = {
  register: (email: string, password: string) =>
    apiRequest<TokenResponse>('/api/v1/auth/register', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({ email, password }),
    }),
  login: (email: string, password: string) =>
    apiRequest<TokenResponse>('/api/v1/auth/login', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({ email, password }),
    }),
  requestEmailOtp: (email: string) =>
    apiRequest<{ accepted: boolean }>('/api/v1/auth/email-otp/request', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({ email }),
    }),
  verifyEmailOtp: (email: string, code: string) =>
    apiRequest<void>('/api/v1/auth/email-otp/verify', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({ email, code }),
    }),
  logout: (refresh_token: string) =>
    apiRequest<void>('/api/v1/auth/logout', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({ refresh_token }),
    }),
  me: () => apiRequest<UserResponse>('/api/v1/users/me'),
  updateMe: (payload: { full_name?: string | null; phone?: string | null }) =>
    apiRequest<UserResponse>('/api/v1/users/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
}

export const organizationsApi = {
  list: () => apiRequest<OrganizationResponse[]>('/api/v1/organizations'),
  create: (name: string, organization_type: OrganizationType) =>
    apiRequest<OrganizationResponse>('/api/v1/organizations', {
      method: 'POST',
      body: JSON.stringify({ name, organization_type }),
    }),
  rename: (organizationId: string, name: string) =>
    apiRequest<OrganizationResponse>(`/api/v1/organizations/${organizationId}`, {
      method: 'PATCH',
      body: JSON.stringify({ name }),
    }),
  listMembers: (organizationId: string) =>
    apiRequest<OrganizationMemberResponse[]>(`/api/v1/organizations/${organizationId}/members`),
  addMember: (organizationId: string, email: string, role: Exclude<OrganizationRole, 'owner'>) =>
    apiRequest<OrganizationMemberResponse>(`/api/v1/organizations/${organizationId}/members`, {
      method: 'POST',
      body: JSON.stringify({ email, role }),
    }),
  updateMemberRole: (organizationId: string, memberUserId: string, role: Exclude<OrganizationRole, 'owner'>) =>
    apiRequest<OrganizationMemberResponse>(`/api/v1/organizations/${organizationId}/members/${memberUserId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
  removeMember: (organizationId: string, memberUserId: string) =>
    apiRequest<void>(`/api/v1/organizations/${organizationId}/members/${memberUserId}`, {
      method: 'DELETE',
    }),
}

export const customersApi = {
  dashboard: () => apiRequest<CustomerDashboardResponse>('/api/v1/customers/me/dashboard'),
  listAddresses: () => apiRequest<CustomerAddressResponse[]>('/api/v1/customers/me/addresses'),
  createAddress: (payload: CustomerAddressInput) =>
    apiRequest<CustomerAddressResponse>('/api/v1/customers/me/addresses', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateAddress: (addressId: string, payload: Partial<CustomerAddressInput>) =>
    apiRequest<CustomerAddressResponse>(`/api/v1/customers/me/addresses/${addressId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteAddress: (addressId: string) =>
    apiRequest<void>(`/api/v1/customers/me/addresses/${addressId}`, {
      method: 'DELETE',
    }),
  getVerificationTerms: () => apiRequest<VerificationTermsResponse>('/api/v1/customers/me/verification-terms'),
  acceptVerificationTerms: (terms_version: string, privacy_policy_version: string) =>
    apiRequest<VerificationTermsResponse>('/api/v1/customers/me/verification-terms/accept', {
      method: 'POST',
      body: JSON.stringify({
        terms_version,
        privacy_policy_version,
        terms_accepted: true,
        privacy_policy_acknowledged: true,
      }),
    }),
  submitIdentityDocument: (documentType: IdentityDocType, file: File) =>
    apiRequest<IdentitySubmissionResponse>(
      `/api/v1/customers/me/identity-submissions${qs({ document_type: documentType })}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': file.type || 'application/octet-stream',
          'X-File-Name': file.name,
        },
        body: file,
      },
    ),
}

export const pricingApi = {
  createQuote: (payload: {
    origin_zone: string
    destination_zone: string
    delivery_tier: string
    package_weight_kg: number
  }) =>
    apiRequest<QuoteResponse>('/api/v1/pricing/quotes', {
      method: 'POST',
      auth: false,
      body: JSON.stringify(payload),
    }),
  listRules: () => apiRequest<PricingRuleResponse[]>('/api/v1/pricing/rules'),
  createRule: (payload: {
    origin_zone: string
    destination_zone: string
    delivery_tier: string
    currency: string
    base_fare_minor: number
    per_kg_minor: number
  }) =>
    apiRequest<PricingRuleResponse>('/api/v1/pricing/rules', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
}

export const shipmentsApi = {
  create: (payload: {
    organization_id: string
    quote_id: string
    origin_zone: string
    destination_zone: string
    delivery_tier: string
    package_weight_kg: number
    pickup_address: string
    destination_address: string
    recipient_name: string
    recipient_phone: string
    package_category: 'documents' | 'food' | 'parcel' | 'electronics'
  }) =>
    apiRequest<ShipmentResponse>('/api/v1/shipments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  list: (params: { organization_id?: string; limit?: number; offset?: number }) =>
    apiRequest<ShipmentResponse[]>(`/api/v1/shipments${qs(params)}`),
  get: (shipmentId: string) => apiRequest<ShipmentResponse>(`/api/v1/shipments/${shipmentId}`),
  bulkCsv: (organizationId: string, csvText: string) =>
    apiRequest<BulkShipmentResponse>(`/api/v1/shipments/bulk${qs({ organization_id: organizationId })}`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/csv' },
      body: csvText,
    }),
  track: (trackingNumber: string) =>
    apiRequest<PublicTrackingResponse>(`/api/v1/tracking/${encodeURIComponent(trackingNumber.trim())}`, {
      auth: false,
    }),
  verifyWaybill: (verificationCode: string) =>
    apiRequest<WaybillVerificationResponse>(
      `/api/v1/waybills/verify/${encodeURIComponent(verificationCode.trim())}`,
      { auth: false },
    ),
  updateStatus: (
    shipmentId: string,
    payload: { status: string; note?: string; proof_method?: ProofMethod; proof_reference?: string },
  ) =>
    apiRequest<ShipmentResponse>(`/api/v1/shipments/${shipmentId}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
}

export const routingApi = {
  route: (params: {
    origin_lat: number
    origin_lon: number
    destination_lat: number
    destination_lon: number
  }) => apiRequest<RouteResponse>(`/api/v1/routing/route${qs(params)}`),
}

export const marketplaceApi = {
  listCategories: () => apiRequest<CategoryResponse[]>('/api/v1/marketplace/categories', { auth: false }),
  listProducts: (params: { search?: string; category_id?: string; limit?: number; offset?: number } = {}) =>
    apiRequest<ProductResponse[]>(`/api/v1/marketplace/products${qs(params)}`, { auth: false }),
  getStorefront: (slug: string, params: { limit?: number; offset?: number } = {}) =>
    apiRequest<PublicStorefrontResponse>(
      `/api/v1/marketplace/stores/${encodeURIComponent(slug.trim())}${qs(params)}`,
      { auth: false },
    ),
}

export const ordersApi = {
  getCart: () => apiRequest<CartResponse>('/api/v1/cart'),
  setCartItem: (product_id: string, quantity: number) =>
    apiRequest<CartResponse>('/api/v1/cart/items', {
      method: 'PUT',
      body: JSON.stringify({ product_id, quantity }),
    }),
  removeCartItem: (productId: string) =>
    apiRequest<CartResponse>(`/api/v1/cart/items/${productId}`, {
      method: 'DELETE',
    }),
  createOrder: (delivery_address_id: string, idempotencyKey: string) =>
    apiRequest<OrderResponse>('/api/v1/orders', {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify({ delivery_address_id }),
    }),
  listOrders: () => apiRequest<OrderResponse[]>('/api/v1/orders'),
  cancelOrder: (orderId: string, reason: string) =>
    apiRequest<OrderResponse>(`/api/v1/orders/${orderId}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
}

export const paymentsApi = {
  initialize: (order_id: string, return_url: string) =>
    apiRequest<PaymentIntentResponse>('/api/v1/payments/initialize', {
      method: 'POST',
      body: JSON.stringify({ order_id, return_url }),
    }),
}

export const merchantApi = {
  dashboard: (organizationId: string) =>
    apiRequest<MerchantDashboardResponse>(`/api/v1/merchant/dashboard${qs({ organization_id: organizationId })}`),
  getStoreProfile: (organizationId: string) =>
    apiRequest<StoreProfileResponse>(`/api/v1/merchant/store-profile${qs({ organization_id: organizationId })}`),
  upsertStoreProfile: (
    organizationId: string,
    payload: {
      storefront_slug: string
      description: string
      support_email?: string | null
      support_phone?: string | null
      website_url?: string | null
      logo_url?: string | null
    },
  ) =>
    apiRequest<StoreProfileResponse>(`/api/v1/merchant/store-profile${qs({ organization_id: organizationId })}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  listProducts: (organizationId: string, params: { limit?: number; offset?: number } = {}) =>
    apiRequest<ProductResponse[]>(`/api/v1/merchant/products${qs({ organization_id: organizationId, ...params })}`),
  createProduct: (payload: {
    organization_id: string
    category_id: string
    title: string
    description: string
    price_minor: number
    currency: string
    weight_kg?: number | null
    length_cm?: number | null
    width_cm?: number | null
    height_cm?: number | null
    initial_stock: number
  }) =>
    apiRequest<ProductResponse>('/api/v1/merchant/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateProduct: (
    productId: string,
    organizationId: string,
    payload: Partial<{
      category_id: string
      title: string
      description: string
      price_minor: number
      weight_kg: number
      length_cm: number
      width_cm: number
      height_cm: number
    }>,
  ) =>
    apiRequest<ProductResponse>(`/api/v1/merchant/products/${productId}${qs({ organization_id: organizationId })}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  adjustInventory: (productId: string, organizationId: string, quantity_delta: number, reason: string) =>
    apiRequest<InventoryMovementResponse>(
      `/api/v1/merchant/products/${productId}/inventory${qs({ organization_id: organizationId })}`,
      {
        method: 'POST',
        body: JSON.stringify({ quantity_delta, reason }),
      },
    ),
  listOrders: (organizationId: string) =>
    apiRequest<MerchantOrderResponse[]>(`/api/v1/merchant/orders${qs({ organization_id: organizationId })}`),
  transitionFulfillment: (
    orderId: string,
    organizationId: string,
    status: 'accepted' | 'preparing' | 'ready_for_pickup' | 'handed_to_rider',
  ) =>
    apiRequest<{ order_id: string; organization_id: string; status: string }>(
      `/api/v1/merchant/orders/${orderId}/fulfillment${qs({ organization_id: organizationId })}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      },
    ),
}

export const deliveryApi = {
  apply: (agent_type: AgentType) =>
    apiRequest<DeliveryAgentResponse>('/api/v1/delivery/agents/apply', {
      method: 'POST',
      body: JSON.stringify({ agent_type }),
    }),
  myProfiles: () => apiRequest<DeliveryAgentResponse[]>('/api/v1/delivery/me'),
  dashboard: (agent_type?: AgentType) =>
    apiRequest<AgentDashboardResponse>(`/api/v1/delivery/me/dashboard${qs({ agent_type })}`),
  listAssignments: (params: { include_history?: boolean; limit?: number; offset?: number } = {}) =>
    apiRequest<AssignmentResponse[]>(`/api/v1/delivery/me/assignments${qs(params)}`),
  setAvailability: (agent_type: AgentType, availability_status: 'online' | 'offline') =>
    apiRequest<DeliveryAgentResponse>('/api/v1/delivery/me/availability', {
      method: 'PATCH',
      body: JSON.stringify({ agent_type, availability_status }),
    }),
  respondAssignment: (assignmentId: string, status: 'accepted' | 'declined', note?: string) =>
    apiRequest<AssignmentResponse>(`/api/v1/delivery/me/assignments/${assignmentId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, note: note?.trim() || null }),
    }),
  createEvent: (
    assignmentId: string,
    payload: { status: string; note?: string; proof_method?: ProofMethod; proof_reference?: string },
  ) =>
    apiRequest<AssignmentResponse>(`/api/v1/delivery/me/assignments/${assignmentId}/events`, {
      method: 'POST',
      body: JSON.stringify({
        status: payload.status,
        note: payload.note?.trim() || null,
        proof_method: payload.proof_method || null,
        proof_reference: payload.proof_reference?.trim() || null,
      }),
    }),
}

export const adminApi = {
  dashboardSummary: () => apiRequest<PlatformDashboardResponse>('/api/v1/admin/dashboard/summary'),
  operationsDashboard: () => apiRequest<DeliveryOperationsDashboardResponse>('/api/v1/admin/operations/dashboard'),
  productReviewQueue: (params: { limit?: number; offset?: number } = {}) =>
    apiRequest<ProductResponse[]>(`/api/v1/admin/products/review-queue${qs(params)}`),
  publishProduct: (productId: string, organizationId: string) =>
    apiRequest<ProductResponse>(
      `/api/v1/admin/products/${productId}/publish${qs({ organization_id: organizationId })}`,
      { method: 'POST' },
    ),
  listIdentitySubmissions: () => apiRequest<IdentitySubmissionResponse[]>('/api/v1/admin/identity-submissions'),
  downloadIdentityDocument: (submissionId: string) =>
    apiDownloadBlob(`/api/v1/admin/identity-submissions/${submissionId}/document`),
  reviewIdentitySubmission: (submissionId: string, status: 'approved' | 'rejected', review_note?: string) =>
    apiRequest<IdentitySubmissionResponse>(`/api/v1/admin/identity-submissions/${submissionId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, review_note: review_note?.trim() || null }),
    }),
  listDeliveryAgents: (params: { agent_type?: string; status?: string; limit?: number; offset?: number } = {}) =>
    apiRequest<DeliveryAgentResponse[]>(`/api/v1/admin/delivery/agents${qs(params)}`),
  updateDeliveryAgentStatus: (agentId: string, status: 'active' | 'suspended') =>
    apiRequest<DeliveryAgentResponse>(`/api/v1/admin/delivery/agents/${agentId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  assignShipmentAgent: (shipmentId: string, delivery_agent_id: string) =>
    apiRequest<AssignmentResponse>(`/api/v1/admin/shipments/${shipmentId}/assignments`, {
      method: 'POST',
      body: JSON.stringify({ delivery_agent_id }),
    }),
  listAuditLogs: (params: { limit?: number; before?: string } = {}) =>
    apiRequest<AuditLogResponse[]>(`/api/v1/admin/audit-logs${qs(params)}`),
}
