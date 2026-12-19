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
      '/departures/{departureId}/manifest': {
        parameters: [{ in: 'path', name: 'departureId', required: true, schema: { type: 'string' } }],
        get: { operationId: 'manifest', tags: ['operations'], responses: { '200': { description: 'Authorized departure operation.' } } },
      },
      '/admin/departures/{departureId}/assignments': {
        parameters: [{ in: 'path', name: 'departureId', required: true, schema: { type: 'string' } }],
        post: {
          operationId: 'assign',
          tags: ['operations'],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['staffId', 'assignmentRole'],
                  properties: {
                    staffId: { type: 'string' },
                    assignmentRole: { type: 'string', enum: ['LeadGuide', 'SupportGuide', 'Coordinator', 'SupportStaff'] },
                    overrideReason: { type: 'string', maxLength: 500 },
                  },
                },
              },
            },
          },
          responses: { '200': { description: 'Staff member assigned to a departure; schedule overlaps require an override reason.' } },
        },
        delete: {
          operationId: 'unassign',
          tags: ['operations'],
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { type: 'object', required: ['staffId'], properties: { staffId: { type: 'string' } } } } },
          },
          responses: { '200': { description: 'Upcoming staff assignment cancelled; assignment history is retained.' } },
        },
      },
      '/departures/{departureId}/check-in': {
        parameters: [{ in: 'path', name: 'departureId', required: true, schema: { type: 'string' } }],
        post: { operationId: 'checkIn', tags: ['operations'], responses: { '200': { description: 'Authorized departure operation.' } } },
      },
      '/departures/{departureId}/lifecycle': {
        parameters: [{ in: 'path', name: 'departureId', required: true, schema: { type: 'string' } }],
        patch: { operationId: 'lifecycle', tags: ['operations'], responses: { '200': { description: 'Authorized departure operation.' } } },
      },
      '/departures/{departureId}/checkpoints': {
        parameters: [{ in: 'path', name: 'departureId', required: true, schema: { type: 'string' } }],
        get: { operationId: 'staffCheckpoints', tags: ['operations'], responses: { '200': { description: 'Authorized departure operation.' } } },
        post: { operationId: 'createCheckpoint', tags: ['operations'], responses: { '200': { description: 'Authorized departure operation.' } } },
        patch: { operationId: 'updateCheckpoint', tags: ['operations'], responses: { '200': { description: 'Authorized departure operation.' } } },
      },
      '/admin/departures/{departureId}/checkpoints': {
        parameters: [{ in: 'path', name: 'departureId', required: true, schema: { type: 'string' } }],
        get: { operationId: 'adminCheckpoints', tags: ['operations'], responses: { '200': { description: 'Authorized departure operation.' } } },
        post: { operationId: 'createAdminCheckpoint', tags: ['operations'], responses: { '200': { description: 'Authorized departure operation.' } } },
        patch: { operationId: 'updateAdminCheckpoint', tags: ['operations'], responses: { '200': { description: 'Authorized departure operation.' } } },
      },

      '/auth/register': { post: { tags: ['auth'], operationId: 'register', responses: { '200': { description: 'Account request completed.' } } } },
      '/auth/login': { post: { tags: ['auth'], operationId: 'login', responses: { '200': { description: 'Account request completed.' } } } },
      '/auth/logout': { post: { tags: ['auth'], operationId: 'logout', responses: { '200': { description: 'Account request completed.' } } } },
      '/auth/refresh': { post: { tags: ['auth'], operationId: 'refresh', responses: { '200': { description: 'Account request completed.' } } } },
      '/auth/verify-email': { post: { tags: ['auth'], operationId: 'verifyEmail', responses: { '200': { description: 'Account request completed.' } } } },
      '/auth/forgot-password': { post: { tags: ['auth'], operationId: 'forgotPassword', responses: { '200': { description: 'Account request completed.' } } } },
      '/auth/verify-password-reset-otp': { post: { tags: ['auth'], operationId: 'verifyPasswordResetOtp', responses: { '200': { description: 'Verification code accepted.' }, '401': { description: 'Verification code is invalid or expired.' } } } },
      '/auth/reset-password': { post: { tags: ['auth'], operationId: 'resetPassword', responses: { '200': { description: 'Account request completed.' } } } },
      '/auth/resend-verification': { post: { tags: ['auth'], operationId: 'resendVerification', responses: { '200': { description: 'Account request completed.' } } } },
      '/auth/staff-setup': { post: { tags: ['auth'], operationId: 'setupStaff', responses: { '200': { description: 'Account request completed.' } } } },
      '/me': {
        get: { operationId: 'getProfile', tags: ['profile'], responses: { '200': { description: 'Own database-backed account profile.' } } },
        patch: {
          operationId: 'updateProfile',
          tags: ['profile'],
          description: 'Admin profile changes require currentPassword. Other account roles retain their existing profile-update behavior.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    currentPassword: { type: 'string', maxLength: 128 },
                    name: { type: 'string', minLength: 1, maxLength: 120 },
                    mobile: { type: 'string', pattern: '^(?:\\+?88)?01[3-9]\\d{8}$' },
                    preferredLanguage: { type: 'string', enum: ['en', 'bn'] },
                    profession: { type: 'string', maxLength: 120 },
                    officeLocation: { type: 'string', maxLength: 160 },
                    bio: { type: 'string', maxLength: 1200 },
                    city: { type: 'string', maxLength: 160 },
                    dateOfBirth: { type: 'string', maxLength: 10 },
                    bloodGroup: { type: 'string', maxLength: 12 },
                    nidMasked: { type: 'string', maxLength: 40 },
                    emergencyName: { type: 'string', maxLength: 120 },
                    emergencyRelation: { type: 'string', maxLength: 80 },
                    emergencyPhone: { type: 'string', maxLength: 24 },
                    dietaryPreference: { type: 'string', maxLength: 300 },
                    seatPreference: { type: 'string', maxLength: 80 },
                    medicalNotes: { type: 'string', maxLength: 1200 },
                    emailReceipts: { type: 'boolean' },
                    tripReminders: { type: 'boolean' },
                    promoUpdates: { type: 'boolean' },
                    avatarUrl: { type: 'string', maxLength: 800000 },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Own profile updated in MongoDB.' },
            '403': { description: 'The current password is incorrect.' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/me/change-password': { post: { tags: ['profile'], operationId: 'changePassword', responses: { '200': { description: 'Password changed; sessions revoked.' } } } },
      '/me/change-email': {
        post: {
          tags: ['profile'],
          operationId: 'requestEmailChange',
          summary: 'Request a login-email change after confirming the current password.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['currentPassword', 'email'],
                  additionalProperties: false,
                  properties: {
                    currentPassword: { type: 'string', maxLength: 128 },
                    email: { type: 'string', format: 'email', maxLength: 254 },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'A 6-digit verification code was queued to the new email address.' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '409': { description: 'The email is already in use or the account changed.' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/me/change-email/verify': {
        post: {
          tags: ['profile'],
          operationId: 'verifyEmailChange',
          summary: 'Verify a new login email with its one-time code and current password.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['email', 'code', 'currentPassword'],
                  additionalProperties: false,
                  properties: {
                    email: { type: 'string', format: 'email', maxLength: 254 },
                    code: { type: 'string', pattern: '^\\d{6}$' },
                    currentPassword: { type: 'string', maxLength: 128 },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'The verified email is now the account login email; refresh sessions are revoked.' },
            '401': { description: 'The verification code is invalid or expired.' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '409': { description: 'The email is already in use or the account changed.' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/me/saved-tours': {
        get: {
          operationId: 'listSavedTours',
          tags: ['profile'],
          responses: { '200': { description: 'Saved package slugs for the authenticated customer.' } },
        },
        patch: {
          operationId: 'updateSavedTour',
          tags: ['profile'],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['slug', 'saved'],
                  properties: {
                    slug: { type: 'string', pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$', maxLength: 120 },
                    saved: { type: 'boolean' },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Saved package list updated for the authenticated customer.' },
            '404': { description: 'Package is not currently published.' },
          },
        },
      },
      '/bookings': {
        get: {
          operationId: 'listMyBookings',
          tags: ['bookings'],
          responses: { '200': { description: 'Bookings owned by the authenticated customer.' } },
        },
      },
      '/payments': {
        get: {
          operationId: 'listMyPayments',
          tags: ['payments'],
          responses: { '200': { description: 'Payments attached to the authenticated customer’s bookings.' } },
        },
      },
      '/contact': {
        post: {
          tags: ['public'],
          operationId: 'submitContactInquiry',
          responses: {
            '200': { description: 'Contact inquiry stored for administrator follow-up.' },
            '422': { description: 'Inquiry fields are invalid.' },
            '429': { description: 'Inquiry rate limit exceeded.' },
          },
        },
      },
      '/company/contact': {
        get: {
          tags: ['public'],
          operationId: 'getPublicCompanyContact',
          summary: 'Read public company and logo branding plus support contact details.',
          responses: {
            '200': {
              description: 'Public company name, brand name and logo, support email, and support phone.',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      data: {
                        type: 'object',
                        required: ['companyName', 'brandName', 'brandLogoUrl', 'supportEmail', 'supportPhone'],
                        properties: {
                          companyName: { type: 'string' },
                          brandName: { type: 'string', minLength: 1, maxLength: 80 },
                          brandLogoUrl: { type: 'string', maxLength: 2048 },
                          supportEmail: { type: 'string', format: 'email' },
                          supportPhone: { type: 'string' },
                        },
                      },
                    },
                  },
                },
              },
            },
            '429': { $ref: '#/components/responses/RateLimited' },
          },
        },
      },
      '/admin/contact-inquiries': {
        get: {
          tags: ['admin'],
          operationId: 'listContactInquiries',
          responses: { '200': { description: 'Recent contact inquiries from MongoDB.' } },
        },
        patch: {
          tags: ['admin'],
          operationId: 'updateContactInquiry',
          responses: {
            '200': { description: 'Inquiry status or internal notes updated.' },
            '404': { description: 'Inquiry not found.' },
            '422': { description: 'Update is invalid.' },
          },
        },
      },
      '/payments/init': {
        post: {
          tags: ['payments'],
          operationId: 'initiateSslCommerzPayment',
          summary: 'Create a server-priced SSLCommerz hosted checkout for a submitted pending booking.',
          parameters: [{
            name: 'Idempotency-Key',
            in: 'header',
            required: true,
            schema: { type: 'string', minLength: 8, maxLength: 200 },
          }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['bookingId', 'paymentType'],
                  properties: {
                    bookingId: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' },
                    paymentType: { type: 'string', enum: ['Full'] },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Hosted checkout URL and server-generated transaction reference.' },
            '409': { description: 'Booking is not payable or gateway is disabled.' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/payments/sslcommerz/callback': {
        get: { tags: ['payments'], operationId: 'sslCommerzReturn', responses: { '303': { description: 'Redirects to the booking checkout result.' } } },
        post: { tags: ['payments'], operationId: 'sslCommerzBrowserCallback', responses: { '303': { description: 'Validates the transaction with SSLCommerz before redirecting.' } } },
      },
      '/payments/sslcommerz/ipn': {
        post: { tags: ['payments'], operationId: 'sslCommerzIpn', responses: { '200': { description: 'Server-validated SSLCommerz payment result.' } } },
      },
      '/staff/my-departures': { get: { tags: ['operations'], operationId: 'listMyDepartures', responses: { '200': { description: 'Departures assigned to the authenticated staff member, including tour and role details.' } } } },
      '/staff/my-departures/{departureId}/itinerary': {
        parameters: [{ in: 'path', name: 'departureId', required: true, schema: { type: 'string' } }],
        get: { tags: ['operations'], operationId: 'getAssignedTourItinerary', responses: { '200': { description: 'Itinerary for a departure assigned to the authenticated staff member.' } } },
      },
      '/staff/notifications': {
        get: { tags: ['operations'], operationId: 'listStaffNotifications', responses: { '200': { description: 'In-app notifications for the authenticated staff account.' } } },
        patch: {
          tags: ['operations'],
          operationId: 'updateStaffNotificationReadState',
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { type: 'object', required: ['id', 'action'], properties: {
              id: { type: 'string' },
              action: { type: 'string', enum: ['read', 'unread'] },
            } } } },
          },
          responses: { '200': { description: 'Updates read state for an owned staff notification.' } },
        },
      },
      '/departures/{departureId}/attendance': {
        parameters: [{ in: 'path', name: 'departureId', required: true, schema: { type: 'string' } }],
        post: { operationId: 'attendance', tags: ['operations'], responses: { '200': { description: 'Authorized departure operation.' } } },
      },
      '/departures/{departureId}/allocations': {
        parameters: [{ in: 'path', name: 'departureId', required: true, schema: { type: 'string' } }],
        post: { operationId: 'allocate', tags: ['operations'], responses: { '200': { description: 'Authorized departure operation.' } } },
      },
      '/tasks': {
        get: {
          operationId: 'listTasks',
          tags: ['operations'],
          parameters: [{ in: 'query', name: 'departureId', schema: { type: 'string' }, description: 'Optional assigned departure filter.' }],
          responses: { '200': { description: 'Tasks visible to the authenticated staff member.' } },
        },
        post: { operationId: 'createTask', tags: ['operations'], responses: { '200': { description: 'Authorized departure operation.' } } },
      },
      '/tasks/{taskId}': {
        parameters: [{ in: 'path', name: 'taskId', required: true, schema: { type: 'string' } }],
        patch: { operationId: 'updateTask', tags: ['operations'], responses: { '200': { description: 'Authorized departure operation.' } } },
        delete: { operationId: 'deleteTask', tags: ['operations'], responses: { '200': { description: 'Authorized departure operation.' } } },
      },
      '/announcements': { post: { tags: ['operations'], operationId: 'broadcast', responses: { '200': { description: 'Authorized departure operation.' } } } },
      '/incidents': { post: { tags: ['operations'], operationId: 'reportIncident', responses: { '200': { description: 'Authorized departure operation.' } } } },
      '/participants/{participantId}': {
        parameters: [{ in: 'path', name: 'participantId', required: true, schema: { type: 'string' } }],
        get: { operationId: 'getParticipantContact', tags: ['operations'], responses: { '200': { description: 'Masked emergency contact for authorized roles.' } } },
        patch: { operationId: 'updateParticipantContact', tags: ['operations'], responses: { '200': { description: 'Encrypted emergency contact update.' } } },
      },
      '/admin/dashboard': {
        get: {
          operationId: 'getAdminDashboardStats',
          tags: ['admin', 'reports'],
          summary: 'Read report-aligned dashboard KPIs, revenue chart, and upcoming departures (MO-26)',
          parameters: [{
            name: 'months',
            in: 'query',
            schema: { type: 'integer', enum: [1, 3, 6, 12], default: 3 },
          }],
          responses: {
            '200': {
              description: 'Admin dashboard aggregates using verified receipts less processed refunds.',
              content: { 'application/json': { schema: { $ref: '#/components/schemas/DashboardStatsEnvelope' } } },
            },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
        patch: {
          operationId: 'updateAdminDashboardItem',
          tags: ['admin'],
          summary: 'Complete an operations task or resolve an incident.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['id', 'kind'],
                  additionalProperties: false,
                  properties: {
                    id: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' },
                    kind: { type: 'string', enum: ['tasks', 'incidents'] },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Operations item updated and audited.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '404': { $ref: '#/components/responses/NotFound' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/admin/bookings': {
        get: {
          operationId: 'listAdminBookings',
          tags: ['admin', 'bookings'],
          summary: 'List the latest booking records with current payment and departure details.',
          responses: {
            '200': { description: 'Admin-only booking list.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
          },
        },
      },
      '/admin/participants': {
        get: {
          operationId: 'listAdminParticipants',
          tags: ['admin', 'participants'],
          summary: 'List participant records linked to their booking, package, departure, and payment.',
          responses: {
            '200': { description: 'Admin-only participant records; sensitive references are not exposed.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
          },
        },
        patch: {
          operationId: 'updateParticipantArrivalStatus',
          tags: ['admin', 'participants'],
          summary: 'Update arrival status for a participant on a confirmed booking.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['participantId', 'arrivalStatus'],
                  properties: {
                    participantId: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' },
                    arrivalStatus: { type: 'string', enum: ['Pending', 'Present', 'Absent'] },
                  },
                  additionalProperties: false,
                },
              },
            },
          },
          responses: {
            '200': { description: 'Arrival status updated and audited.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '409': { description: 'Only participants on confirmed bookings can be checked in.' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/custom-tours': {
        post: {
          operationId: 'submitCustomTourRequest',
          tags: ['custom-tours'],
          summary: 'Submit a validated custom-tour request.',
          responses: {
            '200': { description: 'Custom-tour request stored in MongoDB.' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/admin/custom-tours': {
        get: {
          operationId: 'listAdminCustomTourRequests',
          tags: ['admin', 'custom-tours'],
          summary: 'List recent custom-tour requests for administrators.',
          responses: {
            '200': { description: 'Custom-tour requests with internal notes.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
          },
        },
        patch: {
          operationId: 'updateAdminCustomTourRequest',
          tags: ['admin', 'custom-tours'],
          summary: 'Change a custom-tour request stage or save internal notes.',
          responses: {
            '200': { description: 'Request update saved and audited.' },
            '409': { description: 'Request status changed concurrently.' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/admin/settings/workspace-keys': {
        get: {
          operationId: 'getWorkspaceKeySettings',
          tags: ['admin', 'settings'],
          summary: 'Read whether admin and staff workspace keys are configured; never returns key values.',
          responses: {
            '200': { description: 'Workspace key configuration status.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { description: 'Administrator access is required.' },
          },
        },
        put: {
          operationId: 'updateWorkspaceKeys',
          tags: ['admin', 'settings'],
          summary: 'Create or rotate workspace keys after confirming the current Admin password; values are stored as salted Scrypt hashes.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['currentPassword'],
                  anyOf: [{ required: ['adminKey'] }, { required: ['staffKey'] }],
                  properties: {
                    currentPassword: { type: 'string', maxLength: 128 },
                    adminKey: { type: 'string', minLength: 24, maxLength: 256 },
                    staffKey: { type: 'string', minLength: 24, maxLength: 256 },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Workspace key configuration updated; raw values are not returned.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { description: 'Administrator access is required.' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/admin/settings/sslcommerz': {
        get: {
          operationId: 'getSslCommerzSettings',
          tags: ['admin', 'settings'],
          summary: 'Read SSLCommerz connection settings without returning the Store Password.',
          responses: {
            '200': { description: 'Admin-only payment gateway settings and credential status.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
          },
        },
        put: {
          operationId: 'updateSslCommerzSettings',
          tags: ['admin', 'settings'],
          summary: 'Confirm the current Admin password and save SSLCommerz merchant credentials with the Store Password encrypted at rest.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['currentPassword', 'enabled', 'mode', 'storeId'],
                  properties: {
                    currentPassword: { type: 'string', maxLength: 128 },
                    enabled: { type: 'boolean' },
                    mode: { type: 'string', enum: ['Sandbox', 'Live'] },
                    storeId: { type: 'string', minLength: 1, maxLength: 100 },
                    storePassword: { type: 'string', maxLength: 256 },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Settings saved. The Store Password is never returned.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/admin/settings/email': {
        get: {
          operationId: 'getEmailSettings',
          tags: ['admin', 'settings'],
          summary: 'Read email sender and delivery readiness without exposing the stored app password.',
          responses: {
            '200': { description: 'Email settings status and queued-message count.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
          },
        },
        put: {
          operationId: 'updateEmailSettings',
          tags: ['admin', 'settings'],
          summary: 'Confirm the current Admin password and save a sender email and encrypted Gmail app password.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['currentPassword', 'senderEmail'],
                  additionalProperties: false,
                  properties: {
                    currentPassword: { type: 'string', maxLength: 128 },
                    senderEmail: { type: 'string', format: 'email', maxLength: 254 },
                    appPassword: { type: 'string', maxLength: 256 },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Email settings saved; the app password is never returned.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '422': { $ref: '#/components/responses/ValidationError' },
            '503': { description: 'Email credential encryption is not configured on the server.' },
          },
        },
      },
      '/admin/settings/email/deliver': {
        post: {
          operationId: 'deliverQueuedEmails',
          tags: ['admin', 'settings'],
          summary: 'Process up to 100 queued email notifications.',
          responses: {
            '200': { description: 'Delivery counts and remaining queued-message count.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
          },
        },
      },
      '/admin/settings/email/test': {
        post: {
          operationId: 'sendTestEmail',
          tags: ['admin', 'settings'],
          summary: 'Send a test email to the supplied recipient.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['to'],
                  additionalProperties: false,
                  properties: { to: { type: 'string', format: 'email', maxLength: 254 } },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Test email sent.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '422': { $ref: '#/components/responses/ValidationError' },
            '503': { description: 'Email delivery failed or is not configured.' },
          },
        },
      },
      '/admin/settings/company': {
        get: {
          operationId: 'getCompanySettings',
          tags: ['admin', 'settings'],
          summary: 'Read company and booking-hold defaults.',
          responses: {
            '200': { description: 'Company defaults from MongoDB.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
          },
        },
        put: {
          operationId: 'updateCompanySettings',
          tags: ['admin', 'settings'],
          summary: 'Confirm the current Admin password and save company defaults and the duration used for new seat holds.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: [
                    'currentPassword',
                    'companyName',
                    'brandName',
                    'brandLogoUrl',
                    'supportEmail',
                    'supportPhone',
                    'holdDurationMinutes',
                    'currency',
                    'timezone',
                  ],
                  additionalProperties: false,
                  properties: {
                    currentPassword: { type: 'string', maxLength: 128 },
                    companyName: { type: 'string', minLength: 2, maxLength: 120 },
                    brandName: { type: 'string', minLength: 1, maxLength: 80 },
                    brandLogoUrl: { type: 'string', maxLength: 2048 },
                    supportEmail: { type: 'string', format: 'email', maxLength: 254 },
                    supportPhone: { type: 'string', minLength: 8, maxLength: 24 },
                    holdDurationMinutes: { type: 'integer', minimum: 5, maximum: 60 },
                    currency: { type: 'string', enum: ['BDT'] },
                    timezone: { type: 'string', enum: ['Asia/Dhaka'] },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Company defaults saved to MongoDB.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/admin/settings/branding': {
        put: {
          operationId: 'updateCompanyBranding',
          tags: ['admin', 'settings'],
          summary: 'Confirm the current Admin password and update the public brand name or logo.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['currentPassword'],
                  anyOf: [
                    { required: ['brandName'] },
                    { required: ['brandLogoUrl'] },
                  ],
                  additionalProperties: false,
                  properties: {
                    currentPassword: { type: 'string', maxLength: 128 },
                    brandName: { type: 'string', minLength: 1, maxLength: 80 },
                    brandLogoUrl: {
                      type: 'string',
                      maxLength: 2048,
                      description: 'An uploaded Cloudinary image URL, or an empty string to restore the default logo.',
                    },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Company brand name and/or logo saved.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/admin/history': {
        get: {
          operationId: 'listAdminTourHistory',
          tags: ['admin', 'history'],
          summary: 'List completed and cancelled departures with persisted operational and payment data.',
          responses: {
            '200': { description: 'Historical departures, verified payments, guide assignments, and approved ratings.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
          },
        },
      },
      '/admin/staff': {
        get: { operationId: 'listStaff', tags: ['admin'], responses: { '200': { description: 'Admin staff roster.' } } },
        post: {
          operationId: 'inviteStaff',
          tags: ['admin'],
          description: 'Existing customer accounts can be linked only when both the registered email and mobile match. New staff need unused contact details. Set restoreExistingAccess=true to restore a previously removed staff profile or explicitly reactivate a disabled account. Blocked accounts must be unblocked separately.',
          responses: { '200': { description: 'A new staff invitation is created, an existing active account is linked, or staff access is restored.' } },
        },
      },
      '/admin/staff/{staffId}': {
        parameters: [{ in: 'path', name: 'staffId', required: true, schema: { type: 'string' } }],
        patch: { operationId: 'updateStaff', tags: ['admin'], responses: { '200': { description: 'Staff status or invitation updated.' } } },
        delete: {
          operationId: 'deleteStaff',
          tags: ['admin'],
          summary: 'Remove a staff member from the active directory while preserving history and revoking access.',
          responses: {
            '200': { description: 'Staff hidden, account disabled, and sessions revoked.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '404': { $ref: '#/components/responses/NotFound' },
            '409': { $ref: '#/components/responses/Conflict' },
          },
        },
      },
      '/admin/staff/{staffId}/assignments': {
        parameters: [{ in: 'path', name: 'staffId', required: true, schema: { type: 'string' } }],
        get: { operationId: 'listStaffAssignments', tags: ['admin'], responses: { '200': { description: 'Tour departures and roles assigned to a staff member.' } } },
      },
      '/admin/staff/{staffId}/ledger': {
        parameters: [{ in: 'path', name: 'staffId', required: true, schema: { type: 'string' } }],
        get: { operationId: 'listLedger', tags: ['admin'], responses: { '200': { description: 'Staff disbursal ledger.' } } },
        post: { operationId: 'createLedgerEntry', tags: ['admin'], responses: { '200': { description: 'Staff disbursal ledger.' } } },
        patch: { operationId: 'updateLedgerEntry', tags: ['admin'], responses: { '200': { description: 'Staff disbursal ledger.' } } },
      },
      '/admin/customers': {
        get: {
          operationId: 'listAdminCustomers',
          tags: ['admin', 'customers'],
          summary: 'Search and filter customer accounts (MO-29)',
          parameters: [
            { name: 'q', in: 'query', schema: { type: 'string', maxLength: 120 } },
            {
              name: 'status',
              in: 'query',
              schema: { type: 'string', enum: ['Unverified', 'Active', 'Blocked', 'Disabled'] },
            },
            { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
            { name: 'pageSize', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 25 } },
          ],
          responses: {
            '200': { description: 'Admin-only customer list without credentials or token data.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/admin/customers/{customerId}': {
        parameters: [{ $ref: '#/components/parameters/CustomerId' }],
        get: {
          operationId: 'getAdminCustomer',
          tags: ['admin', 'customers'],
          summary: 'Read customer detail and paginated booking history (MO-29)',
          parameters: [
            { name: 'bookingPage', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
            { name: 'bookingPageSize', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 25 } },
          ],
          responses: {
            '200': { description: 'Customer profile, bookings, package summary, and latest payment status.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '404': { $ref: '#/components/responses/NotFound' },
          },
        },
      },
      '/admin/customers/{customerId}/block': {
        parameters: [{ $ref: '#/components/parameters/CustomerId' }],
        post: {
          operationId: 'blockCustomer',
          tags: ['admin', 'customers'],
          summary: 'Block an active customer and revoke active sessions (MO-29)',
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/CustomerAccessReason' } } },
          },
          responses: {
            '200': { description: 'Customer blocked and active refresh sessions revoked atomically.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '404': { $ref: '#/components/responses/NotFound' },
            '409': { $ref: '#/components/responses/Conflict' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/admin/customers/{customerId}/unblock': {
        parameters: [{ $ref: '#/components/parameters/CustomerId' }],
        post: {
          operationId: 'unblockCustomer',
          tags: ['admin', 'customers'],
          summary: 'Restore a blocked customer to Active status (MO-29)',
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/CustomerAccessReason' } } },
          },
          responses: {
            '200': { description: 'Customer restored; previously revoked sessions remain revoked.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '404': { $ref: '#/components/responses/NotFound' },
            '409': { $ref: '#/components/responses/Conflict' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/admin/operations/live': { get: { tags: ['admin'], operationId: 'liveOperations', responses: { '200': { description: 'Active-tour progress overview.' } } } },

      '/traveller-stories': {
        get: {
          tags: ['public'],
          operationId: 'getTravellerStories',
          summary: 'Read approved public testimonials and completed-trip summary counts.',
          responses: {
            '200': { description: 'Approved testimonials, completed tours, destination count, and traveller count.' },
          },
        },
      },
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
      '/packages': {
        get: {
          tags: ['catalog'],
          summary: 'Search the published package catalog (MO-06)',
          operationId: 'listPublicPackages',
          parameters: [
            { name: 'q', in: 'query', schema: { type: 'string', maxLength: 160 } },
            { name: 'destination', in: 'query', schema: { type: 'string' } },
            { name: 'minPrice', in: 'query', schema: { type: 'integer', minimum: 0 } },
            { name: 'maxPrice', in: 'query', schema: { type: 'integer', minimum: 0 } },
            { name: 'durationMin', in: 'query', schema: { type: 'integer', minimum: 1 } },
            { name: 'durationMax', in: 'query', schema: { type: 'integer', minimum: 1 } },
            { name: 'departureFrom', in: 'query', schema: { type: 'string', format: 'date' } },
            { name: 'departureTo', in: 'query', schema: { type: 'string', format: 'date' } },
            {
              name: 'difficulty',
              in: 'query',
              schema: { type: 'string', enum: ['easy', 'moderate', 'challenging'] },
            },
            {
              name: 'sort',
              in: 'query',
              schema: {
                type: 'string',
                enum: ['recommended', 'price_asc', 'price_desc', 'duration_asc', 'departure_asc', 'newest'],
              },
            },
            { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
            { name: 'pageSize', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 12 } },
            { name: 'lang', in: 'query', schema: { type: 'string', enum: ['en', 'bn'], default: 'en' } },
          ],
          responses: {
            '200': {
              description: 'Published package cards plus pagination metadata.',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      data: { type: 'array', items: { $ref: '#/components/schemas/PublicPackageCard' } },
                      meta: { $ref: '#/components/schemas/Meta' },
                    },
                  },
                },
              },
            },
            '422': { $ref: '#/components/responses/ValidationError' },
            '429': { $ref: '#/components/responses/RateLimited' },
          },
        },
      },
      '/packages/{slug}': {
        get: {
          tags: ['catalog'],
          summary: 'Read a published package detail (MO-07)',
          operationId: 'getPublicPackageDetail',
          parameters: [
            { $ref: '#/components/parameters/PackageSlug' },
            { name: 'lang', in: 'query', schema: { type: 'string', enum: ['en', 'bn'], default: 'en' } },
          ],
          responses: {
            '200': { description: 'Full localized package, itinerary, media, departures, prices, and reviews.' },
            '404': { $ref: '#/components/responses/NotFound' },
            '422': { $ref: '#/components/responses/ValidationError' },
            '429': { $ref: '#/components/responses/RateLimited' },
          },
        },
      },
      '/departures/{departureId}/availability': {
        get: {
          tags: ['catalog'],
          summary: 'Read live public departure availability (MO-07)',
          operationId: 'getDepartureAvailability',
          parameters: [{ $ref: '#/components/parameters/DepartureId' }],
          responses: {
            '200': {
              description: 'Server-derived seats and exact participant prices.',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      data: { $ref: '#/components/schemas/DepartureAvailability' },
                      meta: { $ref: '#/components/schemas/Meta' },
                    },
                  },
                },
              },
            },
            '404': { $ref: '#/components/responses/NotFound' },
            '429': { $ref: '#/components/responses/RateLimited' },
          },
        },
      },
      '/bookings/holds': {
        post: {
          tags: ['booking'],
          summary: 'Create an atomic 15-minute seat hold (MO-09)',
          operationId: 'createSeatHold',
          parameters: [{ name: 'Idempotency-Key', in: 'header', required: true, schema: { type: 'string', minLength: 8, maxLength: 200 } }],
          responses: {
            '200': { description: 'Pending booking and active hold created or replayed.' },
            '409': { $ref: '#/components/responses/Conflict' },
            '422': { $ref: '#/components/responses/ValidationError' },
            '429': { $ref: '#/components/responses/RateLimited' },
          },
        },
      },
      '/bookings/{bookingId}/hold': {
        get: {
          tags: ['booking'],
          summary: 'Read authoritative hold countdown and lazily expire it (MO-10)',
          operationId: 'getBookingHoldState',
          parameters: [
            { name: 'bookingId', in: 'path', required: true, schema: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' } },
            { name: 'Idempotency-Key', in: 'header', required: true, schema: { type: 'string', minLength: 8, maxLength: 200 } },
          ],
          responses: {
            '200': { description: 'No-store authoritative Active/Expired hold state.' },
            '404': { $ref: '#/components/responses/NotFound' },
            '422': { $ref: '#/components/responses/ValidationError' },
            '429': { $ref: '#/components/responses/RateLimited' },
          },
        },
      },
      '/bookings/{bookingId}/submit': {
        post: {
          tags: ['booking'],
          summary: 'Submit participant details and consume an active hold (MO-11)',
          operationId: 'submitBooking',
          parameters: [
            { name: 'bookingId', in: 'path', required: true, schema: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' } },
            { name: 'Idempotency-Key', in: 'header', required: true, schema: { type: 'string', minLength: 8, maxLength: 200 } },
          ],
          responses: {
            '200': { description: 'Booking submitted idempotently; hold consumed.' },
            '404': { $ref: '#/components/responses/NotFound' },
            '409': { $ref: '#/components/responses/Conflict' },
            '422': { $ref: '#/components/responses/ValidationError' },
            '429': { $ref: '#/components/responses/RateLimited' },
          },
        },
      },
      '/bookings/{bookingId}/coupon': {
        post: {
          tags: ['booking', 'promotion'],
          summary: 'Validate and apply one coupon to a pending booking (MO-15)',
          operationId: 'applyBookingCoupon',
          parameters: [
            { name: 'bookingId', in: 'path', required: true, schema: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' } },
            { name: 'Idempotency-Key', in: 'header', required: true, schema: { type: 'string', minLength: 8, maxLength: 200 } },
          ],
          requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/CouponApply' } } } },
          responses: {
            '200': { description: 'Server-calculated discount and authoritative booking price.' },
            '404': { $ref: '#/components/responses/NotFound' },
            '409': { $ref: '#/components/responses/Conflict' },
            '422': { $ref: '#/components/responses/ValidationError' },
            '429': { $ref: '#/components/responses/RateLimited' },
          },
        },
      },
      '/bookings/guest-lookup': {
        post: {
          tags: ['booking'],
          summary: 'Look up a guest booking by reference and email (MO-14)',
          operationId: 'lookupGuestBooking',
          description: 'Rate-limited exact match. Wrong reference/email returns the same generic not-found response.',
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/GuestBookingLookup' } } },
          },
          responses: {
            '200': { description: 'Non-PII booking summary plus a short-lived signed read token.' },
            '404': { $ref: '#/components/responses/NotFound' },
            '422': { $ref: '#/components/responses/ValidationError' },
            '429': { $ref: '#/components/responses/RateLimited' },
          },
        },
      },
      '/admin/bookings/{bookingId}/approve': {
        post: {
          tags: ['admin', 'booking'],
          summary: 'Approve a submitted pending booking (MO-12)',
          operationId: 'approveBooking',
          description: 'Requires interim admin actor headers until RH-08. Confirmation is atomic and idempotent.',
          parameters: [
            { name: 'bookingId', in: 'path', required: true, schema: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' } },
            { name: 'Idempotency-Key', in: 'header', required: true, schema: { type: 'string', minLength: 8, maxLength: 200 } },
          ],
          requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/BookingApproval' } } } },
          responses: {
            '200': { description: 'Booking confirmed once and departure confirmed-seat count incremented once.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '404': { $ref: '#/components/responses/NotFound' },
            '409': { $ref: '#/components/responses/Conflict' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/admin/bookings/{bookingId}/reject': {
        post: {
          tags: ['admin', 'booking'],
          summary: 'Reject a submitted pending booking (MO-12)',
          operationId: 'rejectBooking',
          description: 'Requires a reason, appends status history, and releases the seat reservation exactly once.',
          parameters: [
            { name: 'bookingId', in: 'path', required: true, schema: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' } },
            { name: 'Idempotency-Key', in: 'header', required: true, schema: { type: 'string', minLength: 8, maxLength: 200 } },
          ],
          requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/BookingRejection' } } } },
          responses: {
            '200': { description: 'Booking rejected idempotently with status-history evidence.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '404': { $ref: '#/components/responses/NotFound' },
            '409': { $ref: '#/components/responses/Conflict' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/admin/bookings/{bookingId}/cancel': {
        post: {
          tags: ['admin', 'booking'],
          summary: 'Cancel a pending or confirmed booking',
          operationId: 'cancelBooking',
          parameters: [
            { name: 'bookingId', in: 'path', required: true, schema: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' } },
            { name: 'Idempotency-Key', in: 'header', required: true, schema: { type: 'string', minLength: 8, maxLength: 200 } },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['reason'],
                  additionalProperties: false,
                  properties: { reason: { type: 'string', minLength: 5, maxLength: 500 } },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Booking cancelled idempotently and status history appended.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '404': { $ref: '#/components/responses/NotFound' },
            '409': { $ref: '#/components/responses/Conflict' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/admin/coupons': {
        get: {
          tags: ['admin', 'promotion'],
          summary: 'List coupon policies (MO-15)',
          operationId: 'listCoupons',
          parameters: [
            { name: 'q', in: 'query', schema: { type: 'string', maxLength: 80 } },
            { name: 'status', in: 'query', schema: { type: 'string', enum: ['Draft', 'Active', 'Disabled', 'Expired'] } },
            { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
            { name: 'pageSize', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 25 } },
          ],
          responses: {
            '200': { description: 'Paginated coupon policies and usage counts.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
          },
        },
        post: {
          tags: ['admin', 'promotion'],
          summary: 'Create a coupon policy (MO-15)',
          operationId: 'createCoupon',
          requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/CouponWrite' } } } },
          responses: {
            '200': { description: 'Coupon policy created.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '409': { $ref: '#/components/responses/Conflict' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/admin/coupons/{couponId}': {
        patch: {
          tags: ['admin', 'promotion'],
          summary: 'Update a coupon policy (MO-15)',
          operationId: 'updateCoupon',
          parameters: [{ name: 'couponId', in: 'path', required: true, schema: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' } }],
          requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/CouponPatch' } } } },
          responses: {
            '200': { description: 'Coupon policy updated.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '404': { $ref: '#/components/responses/NotFound' },
            '409': { $ref: '#/components/responses/Conflict' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/admin/activity': {
        get: {
          tags: ['admin'],
          summary: 'Filterable audit activity feed (RH-26)',
          operationId: 'listActivity',
          description:
            'Requires an active authenticated session and the stored Admin role.',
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
      '/admin/packages': {
        get: {
          tags: ['admin', 'catalog'],
          summary: 'List packages for administration (MO-03)',
          operationId: 'listAdminPackages',
          parameters: [
            { name: 'q', in: 'query', schema: { type: 'string' } },
            {
              name: 'status',
              in: 'query',
              schema: { type: 'string', enum: ['Draft', 'Published', 'Archived'] },
            },
            { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
            { name: 'pageSize', in: 'query', schema: { type: 'integer', default: 25 } },
          ],
          responses: {
            '200': { description: 'Paginated package list.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
        post: {
          tags: ['admin', 'catalog'],
          summary: 'Create a draft package (MO-03)',
          operationId: 'createPackage',
          requestBody: {
            required: true,
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/PackageWrite' } },
            },
          },
          responses: {
            '200': { description: 'Draft package created.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '409': { $ref: '#/components/responses/Conflict' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/admin/media': {
        post: {
          tags: ['admin', 'catalog'],
          summary: 'Upload an approved package image',
          operationId: 'uploadPackageMedia',
          requestBody: {
            required: true,
            content: {
              'multipart/form-data': {
                schema: {
                  type: 'object',
                  required: ['file', 'alt'],
                  properties: {
                    file: { type: 'string', format: 'binary', description: 'JPEG, PNG, WebP, or AVIF image up to 5 MB.' },
                    alt: { type: 'string', minLength: 3, maxLength: 160 },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Image uploaded and approved for package use.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '422': { $ref: '#/components/responses/ValidationError' },
            '503': { description: 'Cloudinary upload or metadata persistence failed.' },
          },
        },
      },
      '/admin/media/{mediaId}': {
        patch: {
          tags: ['admin', 'catalog'],
          summary: 'Update the accessible text for an approved package image',
          operationId: 'updatePackageMediaAltText',
          parameters: [{
            name: 'mediaId',
            in: 'path',
            required: true,
            schema: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' },
          }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['alt'],
                  properties: { alt: { type: 'string', minLength: 3, maxLength: 160 } },
                  additionalProperties: false,
                },
              },
            },
          },
          responses: {
            '200': { description: 'Image alt text updated.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '404': { $ref: '#/components/responses/NotFound' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/admin/packages/{packageId}': {
        get: {
          tags: ['admin', 'catalog'],
          summary: 'Read package, media, itinerary, and departures for editing (MO-03)',
          operationId: 'getAdminPackage',
          parameters: [{ $ref: '#/components/parameters/PackageId' }],
          responses: {
            '200': { description: 'Package returned.' },
            '404': { $ref: '#/components/responses/NotFound' },
          },
        },
        patch: {
          tags: ['admin', 'catalog'],
          summary: 'Update a non-archived package (MO-03)',
          operationId: 'updatePackage',
          parameters: [{ $ref: '#/components/parameters/PackageId' }],
          requestBody: {
            required: true,
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/PackagePatch' } },
            },
          },
          responses: {
            '200': { description: 'Package updated.' },
            '409': { $ref: '#/components/responses/Conflict' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/admin/packages/{packageId}/publish': {
        post: {
          tags: ['admin', 'catalog'],
          summary: 'Publish a complete package (MO-03)',
          operationId: 'publishPackage',
          parameters: [{ $ref: '#/components/parameters/PackageId' }],
          responses: {
            '200': { description: 'Package published.' },
            '409': { $ref: '#/components/responses/Conflict' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/admin/packages/{packageId}/archive': {
        post: {
          tags: ['admin', 'catalog'],
          summary: 'Archive a package (MO-03)',
          operationId: 'archivePackage',
          parameters: [{ $ref: '#/components/parameters/PackageId' }],
          responses: {
            '200': { description: 'Package archived.' },
            '404': { $ref: '#/components/responses/NotFound' },
          },
        },
      },
      '/admin/packages/{packageId}/restore': {
        post: {
          tags: ['admin', 'catalog'],
          summary: 'Restore an archived package to Draft',
          operationId: 'restoreArchivedPackage',
          parameters: [{ $ref: '#/components/parameters/PackageId' }],
          responses: {
            '200': { description: 'Package restored as a draft and remains unpublished.' },
            '404': { $ref: '#/components/responses/NotFound' },
            '409': { $ref: '#/components/responses/Conflict' },
          },
        },
      },
      '/admin/packages/{packageId}/itinerary': {
        get: {
          tags: ['admin', 'catalog'],
          summary: 'List ordered itinerary days (MO-04)',
          operationId: 'listItineraryDays',
          parameters: [{ $ref: '#/components/parameters/PackageId' }],
          responses: {
            '200': { description: 'Itinerary days in contiguous order.' },
            '404': { $ref: '#/components/responses/NotFound' },
          },
        },
        post: {
          tags: ['admin', 'catalog'],
          summary: 'Append an itinerary day to a draft package (MO-04)',
          operationId: 'createItineraryDay',
          parameters: [{ $ref: '#/components/parameters/PackageId' }],
          requestBody: {
            required: true,
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/ItineraryDayWrite' } },
            },
          },
          responses: {
            '200': { description: 'Itinerary day created.' },
            '404': { $ref: '#/components/responses/NotFound' },
            '409': { $ref: '#/components/responses/Conflict' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/admin/packages/{packageId}/itinerary/{dayId}': {
        patch: {
          tags: ['admin', 'catalog'],
          summary: 'Edit a draft itinerary day (MO-04)',
          operationId: 'updateItineraryDay',
          parameters: [
            { $ref: '#/components/parameters/PackageId' },
            { $ref: '#/components/parameters/ItineraryDayId' },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/ItineraryDayPatch' } },
            },
          },
          responses: {
            '200': { description: 'Itinerary day updated.' },
            '404': { $ref: '#/components/responses/NotFound' },
            '409': { $ref: '#/components/responses/Conflict' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
        delete: {
          tags: ['admin', 'catalog'],
          summary: 'Delete a draft itinerary day and compact order (MO-04)',
          operationId: 'deleteItineraryDay',
          parameters: [
            { $ref: '#/components/parameters/PackageId' },
            { $ref: '#/components/parameters/ItineraryDayId' },
          ],
          responses: {
            '200': { description: 'Day deleted; remaining ordered itinerary returned.' },
            '404': { $ref: '#/components/responses/NotFound' },
            '409': { $ref: '#/components/responses/Conflict' },
          },
        },
      },
      '/admin/packages/{packageId}/itinerary/reorder': {
        put: {
          tags: ['admin', 'catalog'],
          summary: 'Reorder every itinerary day atomically (MO-04)',
          operationId: 'reorderItineraryDays',
          parameters: [{ $ref: '#/components/parameters/PackageId' }],
          requestBody: {
            required: true,
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/ItineraryReorder' } },
            },
          },
          responses: {
            '200': { description: 'Contiguously reordered itinerary returned.' },
            '404': { $ref: '#/components/responses/NotFound' },
            '409': { $ref: '#/components/responses/Conflict' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/admin/departures': {
        get: {
          tags: ['admin', 'catalog'],
          summary: 'List departures with live capacity (MO-05)',
          operationId: 'listAdminDepartures',
          parameters: [
            { name: 'packageId', in: 'query', schema: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' } },
            {
              name: 'status',
              in: 'query',
              schema: {
                type: 'string',
                enum: ['Draft', 'Published', 'Scheduled', 'InProgress', 'Completed', 'Cancelled'],
              },
            },
            { name: 'from', in: 'query', schema: { type: 'string', format: 'date-time' } },
            { name: 'to', in: 'query', schema: { type: 'string', format: 'date-time' } },
            { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
            { name: 'pageSize', in: 'query', schema: { type: 'integer', default: 25 } },
          ],
          responses: {
            '200': { description: 'Paginated departures with price tiers and availability.' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/admin/packages/{packageId}/departures': {
        post: {
          tags: ['admin', 'catalog'],
          summary: 'Create a draft departure and price tiers (MO-05)',
          operationId: 'createDeparture',
          parameters: [{ $ref: '#/components/parameters/PackageId' }],
          requestBody: {
            required: true,
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/DepartureWrite' } },
            },
          },
          responses: {
            '200': { description: 'Draft departure created atomically.' },
            '404': { $ref: '#/components/responses/NotFound' },
            '409': { $ref: '#/components/responses/Conflict' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/admin/departures/{departureId}': {
        get: {
          tags: ['admin', 'catalog'],
          summary: 'Read one departure with availability (MO-05)',
          operationId: 'getAdminDeparture',
          parameters: [{ $ref: '#/components/parameters/DepartureId' }],
          responses: {
            '200': { description: 'Departure returned.' },
            '404': { $ref: '#/components/responses/NotFound' },
          },
        },
        patch: {
          tags: ['admin', 'catalog'],
          summary: 'Update an editable departure (MO-05)',
          operationId: 'updateDeparture',
          parameters: [{ $ref: '#/components/parameters/DepartureId' }],
          requestBody: {
            required: true,
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/DeparturePatch' } },
            },
          },
          responses: {
            '200': { description: 'Departure updated after capacity protection.' },
            '404': { $ref: '#/components/responses/NotFound' },
            '409': { $ref: '#/components/responses/Conflict' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/admin/departures/{departureId}/publish': {
        post: {
          tags: ['admin', 'catalog'],
          summary: 'Publish a ready draft departure (MO-05)',
          operationId: 'publishDeparture',
          parameters: [{ $ref: '#/components/parameters/DepartureId' }],
          responses: {
            '200': { description: 'Departure published.' },
            '404': { $ref: '#/components/responses/NotFound' },
            '409': { $ref: '#/components/responses/Conflict' },
            '422': { $ref: '#/components/responses/ValidationError' },
          },
        },
      },
      '/admin/departures/{departureId}/cancel': {
        post: {
          tags: ['admin', 'catalog'],
          summary: 'Cancel a published or scheduled departure (MO-05)',
          operationId: 'cancelDeparture',
          parameters: [{ $ref: '#/components/parameters/DepartureId' }],
          requestBody: {
            required: true,
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/DepartureCancel' } },
            },
          },
          responses: {
            '200': { description: 'Departure cancelled and active holds released.' },
            '404': { $ref: '#/components/responses/NotFound' },
            '409': { $ref: '#/components/responses/Conflict' },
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
      parameters: {
        PackageId: {
          name: 'packageId',
          in: 'path',
          required: true,
          schema: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' },
        },
        ItineraryDayId: {
          name: 'dayId',
          in: 'path',
          required: true,
          schema: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' },
        },
        DepartureId: {
          name: 'departureId',
          in: 'path',
          required: true,
          schema: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' },
        },
        CustomerId: {
          name: 'customerId',
          in: 'path',
          required: true,
          schema: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' },
        },
        PackageSlug: {
          name: 'slug',
          in: 'path',
          required: true,
          schema: { type: 'string', pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$' },
        },
      },
      schemas: {
        DashboardStatsEnvelope: {
          type: 'object',
          required: ['data', 'meta'],
          properties: {
            data: {
              type: 'object',
              required: ['updatedAt', 'period', 'kpis', 'series', 'revenueSeries', 'departures'],
              properties: {
                updatedAt: { type: 'string', format: 'date-time' },
                period: {
                  type: 'object',
                  required: ['months', 'start', 'end', 'comparisonStart', 'timezone', 'currency'],
                  properties: {
                    months: { type: 'integer', enum: [1, 3, 6, 12] },
                    start: { type: 'string', format: 'date-time' },
                    end: { type: 'string', format: 'date-time' },
                    comparisonStart: { type: 'string', format: 'date-time' },
                    timezone: { type: 'string', enum: ['Asia/Dhaka'] },
                    currency: { type: 'string', enum: ['BDT'] },
                  },
                },
                kpis: { type: 'object', additionalProperties: { type: 'number' } },
                series: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: { label: { type: 'string' }, count: { type: 'integer', minimum: 0 } },
                  },
                },
                revenueSeries: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      label: { type: 'string' },
                      verifiedReceipts: { type: 'number' },
                      processedRefunds: { type: 'number' },
                      netRevenue: { type: 'number' },
                    },
                  },
                },
                departures: { type: 'array', items: { type: 'object' } },
              },
            },
            meta: { $ref: '#/components/schemas/Meta' },
          },
        },
        Meta: {
          type: 'object',
          properties: {
            correlationId: { type: 'string', format: 'uuid' },
            page: { type: 'integer', minimum: 1 },
            pageSize: { type: 'integer', minimum: 1 },
            total: { type: 'integer', minimum: 0 },
            totalPages: { type: 'integer', minimum: 0 },
          },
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
        CustomerAccessReason: {
          type: 'object',
          additionalProperties: false,
          required: ['reason'],
          properties: {
            reason: { type: 'string', minLength: 3, maxLength: 500 },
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
        PublicPackageCard: {
          type: 'object',
          required: [
            'id',
            'slug',
            'title',
            'shortDescription',
            'destination',
            'durationDays',
            'difficulty',
            'startingPrice',
            'availability',
            'coverImage',
          ],
          properties: {
            id: { type: 'string' },
            slug: { type: 'string' },
            title: { type: 'string' },
            shortDescription: { type: 'string' },
            destination: { type: 'string' },
            durationDays: { type: 'integer' },
            difficulty: { type: 'string', enum: ['easy', 'moderate', 'challenging'] },
            startingPrice: {
              type: 'object',
              properties: {
                amount: { type: 'integer', minimum: 0 },
                currency: { type: 'string', enum: ['BDT'] },
              },
            },
            nextDeparture: { type: 'string', format: 'date-time', nullable: true },
            availability: {
              type: 'object',
              properties: {
                status: { type: 'string', enum: ['available', 'limited', 'sold_out', 'not_open'] },
                seatsLeft: { type: 'integer', minimum: 0 },
              },
            },
            coverImage: {
              type: 'object',
              properties: {
                url: { type: 'string', nullable: true },
                alt: { type: 'string' },
              },
            },
            tag: { type: 'string' },
          },
        },
        DepartureAvailability: {
          type: 'object',
          required: [
            'departureId',
            'capacity',
            'confirmedSeats',
            'heldSeats',
            'availableSeats',
            'status',
            'priceTiers',
            'holdMinutes',
          ],
          properties: {
            departureId: { type: 'string' },
            capacity: { type: 'integer', minimum: 1 },
            confirmedSeats: { type: 'integer', minimum: 0 },
            heldSeats: { type: 'integer', minimum: 0 },
            availableSeats: { type: 'integer', minimum: 0 },
            status: { type: 'string', enum: ['available', 'limited', 'sold_out', 'not_open'] },
            priceTiers: { $ref: '#/components/schemas/DeparturePrices' },
            holdMinutes: { type: 'integer', minimum: 1, example: 15 },
          },
        },
        PackageWrite: {
          type: 'object',
          required: [
            'slug',
            'title',
            'description',
            'destination',
            'durationDays',
            'difficulty',
            'startingPrice',
            'itinerary',
          ],
          properties: {
            slug: { type: 'string', example: 'sajek-slow-high' },
            title: { type: 'string' },
            titleBn: { type: 'string', nullable: true },
            tag: { type: 'string', maxLength: 60, description: 'Optional guest-facing highlight badge.' },
            description: { type: 'string', maxLength: 30000, description: 'Maximum 500 words.' },
            descriptionBn: { type: 'string', nullable: true },
            destination: { type: 'string' },
            durationDays: { type: 'integer', minimum: 1 },
            difficulty: {
              type: 'string',
              enum: ['easy', 'moderate', 'challenging'],
            },
            confirmationMode: { type: 'string', enum: ['AutoPayment', 'AdminApproval'], default: 'AdminApproval' },
            startingPrice: { type: 'integer', minimum: 0, description: 'Exact BDT amount.' },
            inclusions: { type: 'array', maxItems: 100, items: { type: 'string', minLength: 1, maxLength: 240 } },
            exclusions: { type: 'array', maxItems: 100, items: { type: 'string', minLength: 1, maxLength: 240 } },
            departure: {
              type: 'object',
              required: ['startDate', 'endDate', 'meetingPoint', 'capacity', 'prices'],
              properties: {
                startDate: { type: 'string', format: 'date' },
                endDate: { type: 'string', format: 'date' },
                meetingPoint: { type: 'string' },
                capacity: { type: 'integer', minimum: 1 },
                prices: { $ref: '#/components/schemas/DeparturePrices' },
              },
            },
            itinerary: {
              type: 'array',
              minItems: 1,
              maxItems: 90,
              description: 'Provide one itinerary day for every durationDays value.',
              items: { $ref: '#/components/schemas/ItineraryDayWrite' },
            },
            terms: { type: 'string', nullable: true },
            cancellationPolicy: { type: 'string', nullable: true },
            faq: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  question: { type: 'string' },
                  answer: { type: 'string' },
                },
              },
            },
            coverMediaId: { type: 'string', nullable: true },
            galleryMediaIds: { type: 'array', items: { type: 'string' } },
          },
        },
        PackagePatch: {
          type: 'object',
          minProperties: 1,
          properties: {
            slug: { type: 'string' },
            title: { type: 'string' },
            titleBn: { type: 'string', nullable: true },
            tag: { type: 'string', maxLength: 60 },
            description: { type: 'string' },
            descriptionBn: { type: 'string', nullable: true },
            destination: { type: 'string' },
            durationDays: { type: 'integer', minimum: 1 },
            difficulty: {
              type: 'string',
              enum: ['easy', 'moderate', 'challenging'],
            },
            confirmationMode: { type: 'string', enum: ['AutoPayment', 'AdminApproval'] },
            startingPrice: { type: 'integer', minimum: 0 },
            inclusions: { type: 'array', maxItems: 100, items: { type: 'string', minLength: 1, maxLength: 240 } },
            exclusions: { type: 'array', maxItems: 100, items: { type: 'string', minLength: 1, maxLength: 240 } },
            terms: { type: 'string', nullable: true },
            cancellationPolicy: { type: 'string', nullable: true },
            faq: { type: 'array', items: { type: 'object' } },
            coverMediaId: { type: 'string', nullable: true },
            galleryMediaIds: { type: 'array', items: { type: 'string' } },
          },
        },
        ItineraryDayWrite: {
          type: 'object',
          required: ['title', 'body'],
          properties: {
            dayNumber: { type: 'integer', minimum: 1, maximum: 90 },
            title: { type: 'string', minLength: 3, maxLength: 160 },
            titleBn: { type: 'string', nullable: true },
            body: { type: 'string', minLength: 10, maxLength: 30000, description: 'Maximum 500 words.' },
            bodyBn: { type: 'string', nullable: true },
            location: { type: 'string', nullable: true },
            mediaIds: {
              type: 'array',
              maxItems: 20,
              items: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' },
            },
            slots: {
              type: 'array',
              maxItems: 24,
              items: { $ref: '#/components/schemas/ItineraryScheduleSlot' },
            },
          },
        },
        ItineraryScheduleSlot: {
          type: 'object',
          required: ['time', 'window', 'activity'],
          properties: {
            time: { type: 'string', pattern: '^(?:[01]\\d|2[0-3]):[0-5]\\d$', example: '08:30' },
            window: { type: 'string', minLength: 2, maxLength: 40, example: 'Morning' },
            activity: { type: 'string', minLength: 3, maxLength: 30000, description: 'Maximum 500 words.' },
          },
        },
        ItineraryDayPatch: {
          type: 'object',
          minProperties: 1,
          properties: {
            title: { type: 'string', minLength: 3, maxLength: 160 },
            titleBn: { type: 'string', nullable: true },
            body: { type: 'string', minLength: 10, maxLength: 30000, description: 'Maximum 500 words.' },
            bodyBn: { type: 'string', nullable: true },
            location: { type: 'string', nullable: true },
            mediaIds: {
              type: 'array',
              maxItems: 20,
              items: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' },
            },
            slots: {
              type: 'array',
              maxItems: 24,
              items: { $ref: '#/components/schemas/ItineraryScheduleSlot' },
            },
          },
        },
        ItineraryReorder: {
          type: 'object',
          required: ['orderedDayIds'],
          properties: {
            orderedDayIds: {
              type: 'array',
              minItems: 1,
              maxItems: 90,
              uniqueItems: true,
              items: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' },
            },
          },
        },
        DeparturePrices: {
          type: 'object',
          required: ['adult', 'child', 'infant'],
          properties: {
            adult: { type: 'integer', minimum: 0 },
            child: { type: 'integer', minimum: 0 },
            infant: { type: 'integer', minimum: 0 },
          },
        },
        DepartureWrite: {
          type: 'object',
          required: ['startDate', 'endDate', 'meetingPoint', 'capacity', 'prices'],
          properties: {
            startDate: { type: 'string', format: 'date-time' },
            endDate: { type: 'string', format: 'date-time' },
            meetingPoint: { type: 'string', minLength: 3, maxLength: 300 },
            capacity: { type: 'integer', minimum: 1, maximum: 10000 },
            bookingOpensAt: { type: 'string', format: 'date-time', nullable: true },
            bookingClosesAt: { type: 'string', format: 'date-time', nullable: true },
            cancellationCutoffHours: { type: 'integer', minimum: 0, maximum: 8760, default: 48 },
            prices: { $ref: '#/components/schemas/DeparturePrices' },
          },
        },
        DeparturePatch: {
          type: 'object',
          minProperties: 1,
          properties: {
            startDate: { type: 'string', format: 'date-time' },
            endDate: { type: 'string', format: 'date-time' },
            meetingPoint: { type: 'string', minLength: 3, maxLength: 300 },
            capacity: { type: 'integer', minimum: 1, maximum: 10000 },
            bookingOpensAt: { type: 'string', format: 'date-time', nullable: true },
            bookingClosesAt: { type: 'string', format: 'date-time', nullable: true },
            cancellationCutoffHours: { type: 'integer', minimum: 0, maximum: 8760 },
            prices: { $ref: '#/components/schemas/DeparturePrices' },
          },
        },
        DepartureCancel: {
          type: 'object',
          required: ['reason'],
          properties: { reason: { type: 'string', minLength: 5, maxLength: 500 } },
        },
        BookingApproval: {
          type: 'object',
          additionalProperties: false,
          properties: { reason: { type: 'string', minLength: 5, maxLength: 500 } },
        },
        BookingRejection: {
          type: 'object',
          additionalProperties: false,
          required: ['reason'],
          properties: { reason: { type: 'string', minLength: 5, maxLength: 500 } },
        },
        GuestBookingLookup: {
          type: 'object',
          additionalProperties: false,
          required: ['reference', 'email'],
          properties: {
            reference: { type: 'string', minLength: 4, maxLength: 32, example: 'TO-2026-12AB34CD' },
            email: { type: 'string', format: 'email', maxLength: 254 },
          },
        },
        CouponApply: {
          type: 'object',
          additionalProperties: false,
          required: ['code'],
          properties: { code: { type: 'string', minLength: 2, maxLength: 40 } },
        },
        CouponWrite: {
          type: 'object',
          additionalProperties: false,
          required: [
            'code', 'status', 'discountType', 'discountValue', 'minimumBookingAmount',
            'maximumDiscount', 'usageLimit', 'perCustomerLimit', 'validFrom', 'validUntil', 'packageIds',
          ],
          properties: {
            code: { type: 'string', minLength: 2, maxLength: 40 },
            status: { type: 'string', enum: ['Draft', 'Active', 'Disabled'] },
            discountType: { type: 'string', enum: ['Fixed', 'Percentage'] },
            discountValue: { type: 'integer', minimum: 1 },
            minimumBookingAmount: { type: 'integer', minimum: 0 },
            maximumDiscount: { type: 'integer', minimum: 1, nullable: true },
            usageLimit: { type: 'integer', minimum: 1, nullable: true },
            perCustomerLimit: { type: 'integer', minimum: 1 },
            validFrom: { type: 'string', format: 'date-time' },
            validUntil: { type: 'string', format: 'date-time' },
            packageIds: { type: 'array', uniqueItems: true, items: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' } },
          },
        },
        CouponPatch: {
          type: 'object',
          minProperties: 1,
          additionalProperties: false,
          properties: {
            code: { type: 'string', minLength: 2, maxLength: 40 },
            status: { type: 'string', enum: ['Draft', 'Active', 'Disabled'] },
            discountType: { type: 'string', enum: ['Fixed', 'Percentage'] },
            discountValue: { type: 'integer', minimum: 1 },
            minimumBookingAmount: { type: 'integer', minimum: 0 },
            maximumDiscount: { type: 'integer', minimum: 1, nullable: true },
            usageLimit: { type: 'integer', minimum: 1, nullable: true },
            perCustomerLimit: { type: 'integer', minimum: 1 },
            validFrom: { type: 'string', format: 'date-time' },
            validUntil: { type: 'string', format: 'date-time' },
            packageIds: { type: 'array', uniqueItems: true, items: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' } },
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
        Unauthorized: {
          description: 'Missing authenticated actor.',
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/ApiError' } },
          },
        },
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
        NotFound: {
          description: 'Resource not found.',
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/ApiError' } },
          },
        },
        Conflict: {
          description: 'Uniqueness or lifecycle conflict.',
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/ApiError' } },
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
