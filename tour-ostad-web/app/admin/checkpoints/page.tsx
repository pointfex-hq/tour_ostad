'use client';

import { AdminShell } from '@/components/admin-shell';
import { CheckpointManager } from '@/components/checkpoint-manager';

export default function AdminCheckpointsPage() {
  return (
    <AdminShell
      title="Checkpoint monitoring"
      subtitle="Monitor each departure, update checkpoint status, and add or edit stops alongside staff updates."
    >
      <CheckpointManager mode="admin" />
    </AdminShell>
  );
}
