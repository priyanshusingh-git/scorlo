"use client";

import { BottomNav } from "@/components/bottom-nav";
import { AdminCompactNav } from "@/components/admin-compact-nav";
import { getAdminNavItems } from "@/lib/admin-nav-items";
import type { StaffType } from "@/lib/staff-access";

export function AdminBottomNav({ staffType }: { staffType: StaffType }) {
  const items = getAdminNavItems(staffType);

  if (items.length > 5) return <AdminCompactNav items={items} />;
  return <BottomNav items={items} />;
}
