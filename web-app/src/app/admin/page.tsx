'use client';

import React from 'react';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { AdminConsole } from '@/components/admin/AdminConsole';
import {
  ActionButton,
  CardSkeleton,
  HonestEmptyState,
} from '@/components/ui/primitives';
import { useSession } from '@/hooks/use-session';

export default function AdminPage() {
  const { authenticated, isLoading, user } = useSession();

  if (isLoading) {
    return (
      <div className="space-y-4">
        <CardSkeleton lines={2} />
        <CardSkeleton lines={5} />
      </div>
    );
  }

  if (!authenticated || !user) {
    return (
      <HonestEmptyState
        icon={<ShieldAlert className="h-5 w-5" />}
        title="Sign in to access Admin Console"
        description="Administrator credentials are required for platform governance, catalog curation, and audit logs."
        action={
          <Link href="/login">
            <ActionButton>Sign In</ActionButton>
          </Link>
        }
      />
    );
  }

  if (user.role !== 'ADMIN') {
    return (
      <HonestEmptyState
        icon={<ShieldAlert className="h-5 w-5" />}
        title="Admin Access Required (403)"
        description="Your current account role does not grant administrator privileges. Protected routes also enforce RBAC strictly server-side."
        action={
          <Link href="/">
            <ActionButton variant="secondary">Back to Dashboard</ActionButton>
          </Link>
        }
      />
    );
  }

  return <AdminConsole currentUserId={user.id} />;
}
