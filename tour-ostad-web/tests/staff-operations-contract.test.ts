import assert from 'node:assert/strict';
import test from 'node:test';
import { buildOpenApiSpec } from '../lib/server/openapi';

type Operation = {
  get?: { operationId?: string };
  post?: { operationId?: string };
  patch?: { operationId?: string };
  delete?: { operationId?: string };
};

test('publishes Admin assignment management and staff live-data contracts', () => {
  const paths = buildOpenApiSpec().paths as Record<string, Operation>;
  assert.equal(paths['/admin/staff/{staffId}/assignments']?.get?.operationId, 'listStaffAssignments');
  assert.equal(paths['/admin/departures/{departureId}/assignments']?.post?.operationId, 'assign');
  assert.equal(paths['/admin/departures/{departureId}/assignments']?.delete?.operationId, 'unassign');
  assert.equal(paths['/staff/my-departures/{departureId}/itinerary']?.get?.operationId, 'getAssignedTourItinerary');
  assert.equal(paths['/staff/notifications']?.get?.operationId, 'listStaffNotifications');
  assert.equal(paths['/staff/notifications']?.patch?.operationId, 'updateStaffNotificationReadState');
  assert.equal(paths['/tasks']?.get?.operationId, 'listTasks');
});
