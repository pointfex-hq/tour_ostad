// RH-04: OpenAPI 3.0 specification for the v1 API (SRS 6.2).
// Rule: every new endpoint is added here in the same commit that builds it.
// Served as JSON by app/api/v1/openapi/route.ts; importable by Swagger UI,
// Postman (OT-15) and the frontend teams. Keep it in sync with the routes.

export const OPENAPI_VERSION = '3.0.3';

export function buildOpenApiSpec(): Record<string, unknown> {
  return {
    openapi: OPENAPI_VERSION,
    info: {
      title: 'Tour Ostad API',
      version: '0.1.0',
      description:
        'Backend API routes of the single Next.js full-stack codebase (SRS 2.5). ' +
        'All responses use the shared envelope (RH-03): success is { data, meta }, ' +
        'failure is { error: { code, message, fields?, correlationId } }.',
    },
    servers: [{ url: '/api/v1', description: 'Versioned API base' }],
    paths: {
      '/health': {
        get: {
          tags: ['system'],
          summary: 'Liveness check (RH-01)',
          operationId: 'getHealth',
          responses: {
            '200': {
              description: 'API layer is running.',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      data: { $ref: '#/components/schemas/HealthData' },
                      meta: { $ref: '#/components/schemas/Meta' },
                    },
                  },
                },
              },
            },
            '429': { $ref: '#/components/responses/RateLimited' },
          },
        },
      },
      '/admin/activity': {
        get: {
          tags: ['admin'],
          summary: 'Filterable audit activity feed (RH-26)',
          operationId: 'listActivity',
          description:
            'Admin only. Until RH-08 lands, callers present `x-actor-role: admin` ' +
            '(interim check); anything else receives 403 and zero record data.',
          parameters: [
            { name: 'actorId', in: 'query', schema: { type: 'string' } },
            { name: 'action', in: 'query', schema: { type: 'string' } },
            { name: 'targetType', in: 'query', schema: { type: 'string' } },
            { name: 'targetId', in: 'query', schema: { type: 'string' } },
            {
              name: 'outcome',
              in: 'query',
              schema: { type: 'string', enum: ['success', 'failure'] },
            },
            { name: 'from', in: 'query', schema: { type: 'string', format: 'date-time' } },
            { name: 'to', in: 'query', schema: { type: 'string', format: 'date-time' } },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 25 } },
            { name: 'offset', in: 'query', schema: { type: 'integer', default: 0 } },
          ],
          responses: {
            '200': {
              description: 'Newest-first page of audit events.',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      data: {
                        type: 'object',
                        properties: {
                          events: {
                            type: 'array',
                            items: { $ref: '#/components/schemas/AuditEvent' },
                          },
                          total: { type: 'integer' },
                          limit: { type: 'integer' },
                          offset: { type: 'integer' },
                        },
                      },
                      meta: { $ref: '#/components/schemas/Meta' },
                    },
                  },
                },
              },
            },
            '403': { $ref: '#/components/responses/Forbidden' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/admin/notifications': {
        get: {
          tags: ['admin', 'notifications'],
          summary: 'List notification delivery logs (MO-25)',
          operationId: 'listNotificationLogs',
          description: 'Admin-only, newest-first delivery log. Recipient addresses are masked.',
          parameters: [
            {
              name: 'status',
              in: 'query',
              schema: { type: 'string', enum: ['Queued', 'Sending', 'Sent', 'Failed', 'Read'] },
            },
            {
              name: 'channel',
              in: 'query',
              schema: { type: 'string', enum: ['InApp', 'Email', 'SMS', 'WhatsApp'] },
            },
            { name: 'templateKey', in: 'query', schema: { type: 'string' } },
            { name: 'subjectType', in: 'query', schema: { type: 'string' } },
            { name: 'from', in: 'query', schema: { type: 'string', format: 'date-time' } },
            { name: 'to', in: 'query', schema: { type: 'string', format: 'date-time' } },
            { name: 'page', in: 'query', schema: { type: 'integer', default: 1, minimum: 1 } },
            { name: 'pageSize', in: 'query', schema: { type: 'integer', default: 25, minimum: 1, maximum: 100 } },
          ],
          responses: {
            '200': {
              description: 'Paginated notification delivery records.',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      data: { type: 'array', items: { $ref: '#/components/schemas/NotificationLog' } },
                      meta: { $ref: '#/components/schemas/Meta' },
                    },
                  },
                },
              },
            },
            '403': { $ref: '#/components/responses/Forbidden' },
            '422': { $ref: '#/components/responses/ValidationError' },
            '429': { $ref: '#/components/responses/RateLimited' },
          },
        },
      },
      '/admin/notifications/{notificationId}/retry': {
        post: {
          tags: ['admin', 'notifications'],
          summary: 'Queue another attempt for a failed notification (MO-25)',
          operationId: 'retryFailedNotification',
          parameters: [
            {
              name: 'notificationId',
              in: 'path',
              required: true,
              schema: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' },
            },
          ],
          responses: {
            '200': {
              description: 'Failed delivery returned to the durable queue.',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      data: { $ref: '#/components/schemas/NotificationLog' },
                      meta: { $ref: '#/components/schemas/Meta' },
                    },
                  },
                },
              },
            },
            '403': { $ref: '#/components/responses/Forbidden' },
            '404': { description: 'Notification not found.' },
            '409': { description: 'Not failed or the maximum of three attempts was reached.' },
            '429': { $ref: '#/components/responses/RateLimited' },
          },
        },
      },
      '/cms/public/{slug}': {
        get: {
          tags: ['cms'],
          summary: 'Read eligible published CMS content (MO-27)',
          operationId: 'getPublicCmsContent',
          parameters: [
            { name: 'slug', in: 'path', required: true, schema: { type: 'string' } },
            { name: 'lang', in: 'query', schema: { type: 'string', enum: ['en', 'bn'], default: 'en' } },
          ],
          responses: {
            '200': {
              description: 'Published content within its optional display interval.',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      data: { $ref: '#/components/schemas/CmsContent' },
                      meta: { $ref: '#/components/schemas/Meta' },
                    },
                  },
                },
              },
            },
            '404': { description: 'No eligible published content exists.' },
            '429': { $ref: '#/components/responses/RateLimited' },
          },
        },
      },
      '/admin/cms': {
        get: {
          tags: ['admin', 'cms'],
          summary: 'List CMS content (MO-27)',
          operationId: 'listCmsContent',
          parameters: [
            { name: 'contentType', in: 'query', schema: { type: 'string' } },
            { name: 'status', in: 'query', schema: { type: 'string', enum: ['Draft', 'Published', 'Archived'] } },
            { name: 'language', in: 'query', schema: { type: 'string', enum: ['en', 'bn'] } },
            { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
            { name: 'pageSize', in: 'query', schema: { type: 'integer', default: 25, maximum: 100 } },
          ],
          responses: {
            '200': { description: 'Paginated CMS content.' },
            '403': { $ref: '#/components/responses/Forbidden' },
          },
        },
        post: {
          tags: ['admin', 'cms'],
          summary: 'Create CMS content (MO-27)',
          operationId: 'createCmsContent',
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/CmsContentWrite' } } },
          },
          responses: {
            '200': { description: 'CMS content created.' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '409': { description: 'Slug/language already exists.' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/admin/cms/{slug}': {
        get: {
          tags: ['admin', 'cms'],
          summary: 'Read CMS content including version history (MO-27)',
          operationId: 'getAdminCmsContent',
          parameters: [
            { name: 'slug', in: 'path', required: true, schema: { type: 'string' } },
            { name: 'lang', in: 'query', schema: { type: 'string', enum: ['en', 'bn'], default: 'en' } },
          ],
          responses: {
            '200': { description: 'CMS content and version history.' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '404': { description: 'CMS content not found.' },
          },
        },
        patch: {
          tags: ['admin', 'cms'],
          summary: 'Create the next CMS content version (MO-27)',
          operationId: 'updateCmsContent',
          parameters: [
            { name: 'slug', in: 'path', required: true, schema: { type: 'string' } },
            { name: 'lang', in: 'query', schema: { type: 'string', enum: ['en', 'bn'], default: 'en' } },
          ],
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/CmsContentWrite' } } },
          },
          responses: {
            '200': { description: 'New CMS version stored; prior version retained in history.' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '404': { description: 'CMS content not found.' },
            '409': { description: 'Concurrent edit conflict.' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/openapi': {
        get: {
          tags: ['system'],
          summary: 'This OpenAPI document (RH-04)',
          operationId: 'getOpenApi',
          responses: {
            '200': { description: 'The OpenAPI 3.0 specification as JSON.' },
          },
        },
      },
    },
    components: {
      schemas: {
        Meta: {
          type: 'object',
          properties: { correlationId: { type: 'string', format: 'uuid' } },
        },
        ApiError: {
          type: 'object',
          properties: {
            error: {
              type: 'object',
              required: ['code', 'message', 'correlationId'],
              properties: {
                code: {
                  type: 'string',
                  enum: [
                    'VALIDATION_ERROR',
                    'UNAUTHORIZED',
                    'FORBIDDEN',
                    'NOT_FOUND',
                    'CONFLICT',
                    'RATE_LIMITED',
                    'SERVICE_ERROR',
                  ],
                },
                message: { type: 'string' },
                fields: { type: 'object', additionalProperties: { type: 'string' } },
                correlationId: { type: 'string' },
              },
            },
          },
        },
        HealthData: {
          type: 'object',
          properties: {
            status: { type: 'string', example: 'ok' },
            service: { type: 'string', example: 'tour-ostad' },
            version: { type: 'string', example: '0.1.0' },
            env: { type: 'string', example: 'development' },
            mongodb: { type: 'string', example: 'configured' },
            time: { type: 'string', format: 'date-time' },
          },
        },
        NotificationLog: {
          type: 'object',
          required: [
            'id',
            'recipient',
            'eventId',
            'templateKey',
            'channel',
            'status',
            'attemptCount',
            'maxAttempts',
            'retryEligible',
          ],
          properties: {
            id: { type: 'string' },
            recipient: { type: 'string', description: 'Masked destination or recipient user ID.' },
            eventId: { type: 'string' },
            subjectType: { type: 'string' },
            subjectId: { type: 'string' },
            templateKey: { type: 'string' },
            channel: { type: 'string', enum: ['InApp', 'Email', 'SMS', 'WhatsApp'] },
            status: { type: 'string', enum: ['Queued', 'Sending', 'Sent', 'Failed', 'Read'] },
            attemptCount: { type: 'integer', minimum: 0 },
            maxAttempts: { type: 'integer', example: 3 },
            retryEligible: { type: 'boolean' },
            nextAttemptAt: { type: 'string', format: 'date-time', nullable: true },
            sentAt: { type: 'string', format: 'date-time', nullable: true },
            failureReason: { type: 'string', nullable: true },
            errorCode: { type: 'string', nullable: true },
            providerMessageId: { type: 'string', nullable: true },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        CmsContent: {
          type: 'object',
          required: ['id', 'slug', 'contentType', 'language', 'title', 'body', 'version'],
          properties: {
            id: { type: 'string' },
            slug: { type: 'string' },
            contentType: { type: 'string', enum: ['Page', 'Banner', 'FAQ', 'Terms', 'About', 'Home'] },
            language: { type: 'string', enum: ['en', 'bn'] },
            title: { type: 'string' },
            body: { type: 'string' },
            status: { type: 'string', enum: ['Draft', 'Published', 'Archived'] },
            version: { type: 'integer', minimum: 1 },
            mediaIds: { type: 'array', items: { type: 'string' } },
            altText: { type: 'string', nullable: true },
            targetUrl: { type: 'string', nullable: true },
            displayOrder: { type: 'integer', minimum: 0 },
            startsAt: { type: 'string', format: 'date-time', nullable: true },
            endsAt: { type: 'string', format: 'date-time', nullable: true },
            publishedAt: { type: 'string', format: 'date-time', nullable: true },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        CmsContentWrite: {
          type: 'object',
          properties: {
            slug: { type: 'string', pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$' },
            contentType: { type: 'string', enum: ['Page', 'Banner', 'FAQ', 'Terms', 'About', 'Home'] },
            language: { type: 'string', enum: ['en', 'bn'] },
            title: { type: 'string', maxLength: 200 },
            body: { type: 'string', maxLength: 50000, description: 'Plain text; HTML is rejected.' },
            status: { type: 'string', enum: ['Draft', 'Published', 'Archived'] },
            mediaIds: { type: 'array', maxItems: 20, items: { type: 'string' } },
            altText: { type: 'string', nullable: true, maxLength: 300 },
            targetUrl: { type: 'string', nullable: true },
            displayOrder: { type: 'integer', minimum: 0 },
            startsAt: { type: 'string', format: 'date-time', nullable: true },
            endsAt: { type: 'string', format: 'date-time', nullable: true },
          },
        },
        AuditEvent: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            occurredAt: { type: 'string', format: 'date-time' },
            actorId: { type: 'string', nullable: true },
            actorType: {
              type: 'string',
              enum: ['user', 'staff', 'system', 'guest', 'provider'],
            },
            actorRole: { type: 'string', nullable: true },
            action: { type: 'string' },
            targetType: { type: 'string' },
            targetId: { type: 'string' },
            outcome: { type: 'string', enum: ['success', 'failure'] },
            reason: { type: 'string', nullable: true },
            correlationId: { type: 'string', nullable: true },
            detail: { type: 'object', nullable: true },
          },
        },
      },
      responses: {
        ValidationError: {
          description: 'Invalid input; fix the highlighted fields.',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ApiError' },
            },
          },
        },
        Forbidden: {
          description: 'Authenticated but not permitted. No record data returned.',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ApiError' },
            },
          },
        },
        RateLimited: {
          description: 'Threshold exceeded; retry after X-RateLimit-Reset.',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ApiError' },
            },
          },
        },
      },
    },
  };
}
