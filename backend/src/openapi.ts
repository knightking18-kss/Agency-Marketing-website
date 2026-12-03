/**
 * OpenAPI 3.1 document. Served at GET /api/openapi.json. Kept as a typed object
 * (no external swagger-ui dependency; point any OpenAPI viewer at the URL).
 */

const errorSchema = {
  type: 'object',
  properties: {
    success: { const: false },
    error: { type: 'string' },
    code: {
      type: 'string',
      enum: [
        'VALIDATION_ERROR',
        'UNAUTHENTICATED',
        'FORBIDDEN',
        'NOT_FOUND',
        'CONFLICT',
        'RATE_LIMITED',
        'BAD_REQUEST',
        'PAYLOAD_TOO_LARGE',
        'UNSUPPORTED_MEDIA_TYPE',
        'INTERNAL',
      ],
    },
    details: {},
    requestId: { type: 'string' },
  },
  required: ['success', 'error', 'code'],
};

const ok = {
  description: 'OK',
  content: { 'application/json': { schema: { type: 'object', properties: { success: { const: true } } } } },
};

const namedSchemas = {
  BrandEnquiry: {
    type: 'object',
    required: ['company', 'email', 'campaignType', 'budget', 'brief'],
    properties: {
      company: { type: 'string' },
      email: { type: 'string', format: 'email' },
      campaignType: { type: 'string' },
      budget: { type: 'string' },
      brief: { type: 'string' },
      captchaToken: { type: 'string' },
      website: { type: 'string', description: 'honeypot; must be empty' },
    },
  },
  CreatorApplication: {
    type: 'object',
    required: ['name', 'instagram', 'followers', 'category', 'city', 'email', 'phone'],
    properties: {
      name: { type: 'string' },
      instagram: { type: 'string' },
      followers: { type: ['string', 'number'] },
      category: { type: 'string' },
      city: { type: 'string' },
      email: { type: 'string', format: 'email' },
      phone: { type: 'string' },
      portfolio: { type: 'string', format: 'uri' },
      captchaToken: { type: 'string' },
      website: { type: 'string', description: 'honeypot; must be empty' },
    },
  },
  Contact: {
    type: 'object',
    required: ['name', 'email', 'message'],
    properties: {
      name: { type: 'string' },
      email: { type: 'string', format: 'email' },
      message: { type: 'string' },
      company: { type: 'string' },
      phone: { type: 'string' },
      captchaToken: { type: 'string' },
      website: { type: 'string', description: 'honeypot; must be empty' },
    },
  },
  AnalyticsEvent: {
    type: 'object',
    required: ['name'],
    properties: { name: { type: 'string' }, path: { type: 'string' }, props: { type: 'object' } },
  },
};

function validation() {
  return {
    description: 'Validation error',
    content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
  };
}
function errorResp() {
  return { description: 'Error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } };
}
function adminCrud() {
  return {
    get: { tags: ['Admin'], responses: { '200': ok } },
    post: {
      tags: ['Admin'],
      security: [{ sessionCookie: [], csrf: [] }],
      responses: { '201': ok, '422': validation() },
    },
  };
}

export const openApiSpec = {
  openapi: '3.1.0',
  info: {
    title: 'MSM Entertainment API',
    version: '1.0.0',
    description:
      'Backend for the MSM Entertainment marketing site: contact/lead capture, admin auth (RBAC), content CRUD, lead management, newsletter double opt-in, privacy-friendly analytics. ' +
      'All responses share `{ success: true, data }` or `{ success: false, error, code }`.',
  },
  servers: [{ url: '/', description: 'same origin' }],
  tags: [
    { name: 'Leads' },
    { name: 'Admin Auth' },
    { name: 'Admin' },
    { name: 'Content' },
    { name: 'Newsletter' },
    { name: 'Analytics' },
    { name: 'System' },
  ],
  components: {
    securitySchemes: {
      sessionCookie: { type: 'apiKey', in: 'cookie', name: 'msm_session' },
      csrf: { type: 'apiKey', in: 'header', name: 'X-CSRF-Token' },
    },
    schemas: { Error: errorSchema, ...namedSchemas },
  },
  security: [{ sessionCookie: [] }],
  paths: {
    '/health': { get: { tags: ['System'], summary: 'Liveness', security: [], responses: { '200': ok } } },
    '/ready': {
      get: {
        tags: ['System'],
        summary: 'Readiness (checks DB)',
        security: [],
        responses: { '200': ok, '503': { description: 'not ready' } },
      },
    },

    '/api/brand-enquiries': {
      post: {
        tags: ['Leads'],
        summary: 'Brand campaign enquiry',
        security: [],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/BrandEnquiry' } } },
        },
        responses: { '201': ok, '422': validation(), '429': { description: 'rate limited' } },
      },
    },
    '/api/creator-applications': {
      post: {
        tags: ['Leads'],
        summary: 'Creator application',
        security: [],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/CreatorApplication' } } },
        },
        responses: { '201': ok, '422': validation(), '429': { description: 'rate limited' } },
      },
    },
    '/api/leads': {
      post: {
        tags: ['Leads'],
        summary: 'Generic contact lead',
        security: [],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/Contact' } } },
        },
        responses: { '201': ok, '422': validation() },
      },
    },
    '/api/contact': {
      post: {
        tags: ['Leads'],
        summary: 'Alias of /api/leads',
        security: [],
        responses: { '201': ok, '422': validation() },
      },
    },

    '/api/admin/auth/login': {
      post: {
        tags: ['Admin Auth'],
        summary: 'Login (sets httpOnly session + CSRF cookies)',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: { email: { type: 'string', format: 'email' }, password: { type: 'string' } },
              },
            },
          },
        },
        responses: { '200': ok, '401': errorResp(), '429': { description: 'rate limited' } },
      },
    },
    '/api/admin/auth/logout': {
      post: {
        tags: ['Admin Auth'],
        summary: 'Logout',
        security: [{ sessionCookie: [], csrf: [] }],
        responses: { '200': ok },
      },
    },
    '/api/admin/auth/me': {
      get: { tags: ['Admin Auth'], summary: 'Current user + CSRF token', responses: { '200': ok, '401': errorResp() } },
    },
    '/api/admin/auth/password': {
      post: {
        tags: ['Admin Auth'],
        summary: 'Change own password',
        security: [{ sessionCookie: [], csrf: [] }],
        responses: { '200': ok, '401': errorResp() },
      },
    },

    '/api/admin/leads': { get: { tags: ['Admin'], summary: 'List/filter/search leads', responses: { '200': ok } } },
    '/api/admin/leads/{id}': {
      get: { tags: ['Admin'], responses: { '200': ok, '404': errorResp() } },
      patch: {
        tags: ['Admin'],
        summary: 'Update status',
        security: [{ sessionCookie: [], csrf: [] }],
        responses: { '200': ok, '422': validation() },
      },
    },
    '/api/admin/leads/export.csv': {
      get: {
        tags: ['Admin'],
        summary: 'CSV export',
        responses: { '200': { description: 'text/csv', content: { 'text/csv': {} } } },
      },
    },

    '/api/admin/users': {
      get: { tags: ['Admin'], responses: { '200': ok } },
      post: {
        tags: ['Admin'],
        security: [{ sessionCookie: [], csrf: [] }],
        responses: { '201': ok, '409': errorResp() },
      },
    },

    '/api/admin/services': adminCrud(),
    '/api/admin/portfolio': adminCrud(),
    '/api/admin/testimonials': adminCrud(),
    '/api/admin/team': adminCrud(),
    '/api/admin/posts': adminCrud(),
    '/api/admin/media': {
      get: { tags: ['Admin'], responses: { '200': ok } },
      post: {
        tags: ['Admin'],
        summary: 'Upload image',
        security: [{ sessionCookie: [], csrf: [] }],
        requestBody: {
          content: {
            'multipart/form-data': {
              schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } },
            },
          },
        },
        responses: { '201': ok, '413': errorResp(), '415': errorResp() },
      },
    },
    '/api/admin/newsletter/subscribers': { get: { tags: ['Admin'], responses: { '200': ok } } },
    '/api/admin/analytics/summary': { get: { tags: ['Admin', 'Analytics'], responses: { '200': ok } } },

    '/api/content/services': { get: { tags: ['Content'], security: [], responses: { '200': ok } } },
    '/api/content/portfolio': { get: { tags: ['Content'], security: [], responses: { '200': ok } } },
    '/api/content/case-studies': { get: { tags: ['Content'], security: [], responses: { '200': ok } } },
    '/api/content/testimonials': { get: { tags: ['Content'], security: [], responses: { '200': ok } } },
    '/api/content/team': { get: { tags: ['Content'], security: [], responses: { '200': ok } } },
    '/api/content/posts': { get: { tags: ['Content'], security: [], responses: { '200': ok } } },
    '/api/content/blog': { get: { tags: ['Content'], security: [], responses: { '200': ok } } },

    '/api/newsletter/subscribe': {
      post: {
        tags: ['Newsletter'],
        summary: 'Double opt-in signup',
        security: [],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email'],
                properties: { email: { type: 'string', format: 'email' }, source: { type: 'string' } },
              },
            },
          },
        },
        responses: { '200': ok, '422': validation() },
      },
    },
    '/api/newsletter/confirm': {
      get: { tags: ['Newsletter'], summary: 'Confirm double opt-in token', security: [], responses: { '200': ok } },
    },
    '/api/newsletter/unsubscribe': {
      get: { tags: ['Newsletter'], security: [], responses: { '200': ok } },
      post: {
        tags: ['Newsletter'],
        summary: 'One-click unsubscribe (RFC 8058)',
        security: [],
        responses: { '200': ok },
      },
    },

    '/api/analytics/events': {
      post: {
        tags: ['Analytics'],
        summary: 'Track event (no PII; sampled)',
        security: [],
        requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/AnalyticsEvent' } } } },
        responses: { '202': ok },
      },
    },
  },
};
