import { requireMessContext } from "@/lib/auth";
import { formatBdPhoneLocal } from "@/lib/phone";
import { getUnreadNotificationCount } from "@/lib/queries";
import { AppHeaderClient } from "./app-header-client";
import { BottomNav } from "./bottom-nav";
import { PwaRuntime } from "./pwa-runtime";

export async function AppHeader() {
  const { user, mess, membership, messes } = await requireMessContext();

  return (
    <AppHeaderClient
      messName={mess.name}
      role={membership.role}
      userName={user.name}
      phoneLocal={formatBdPhoneLocal(user.phone)}
      messCount={messes.length}
    />
  );
}

export async function BottomNavWithAlerts() {
  const context = await requireMessContext();
  const unreadCount = await getUnreadNotificationCount(
    context.mess.id,
    context.user.id
  );
  return <BottomNav unreadCount={unreadCount} />;
}

export async function PwaRuntimeSlot() {
  const context = await requireMessContext();
  return <PwaRuntime userId={context.user.id} messId={context.mess.id} />;
}
