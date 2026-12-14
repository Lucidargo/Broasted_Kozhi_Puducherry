import RecentOrders from '../RecentOrders';
import type { Order } from '../../types/billing';

interface LiveOrdersPageProps {
  onViewOrder: (order: Order) => void;
  onToggleSidebar: () => void;
  collapsed?: boolean;
  onEditOrder?: (order: Order) => void;
}

export default function LiveOrdersPage({
  onViewOrder,
  onToggleSidebar,
  collapsed,
  onEditOrder,
}: LiveOrdersPageProps) {
  return (
    <RecentOrders
      onView={onViewOrder}
      onToggleSidebar={onToggleSidebar}
      collapsed={collapsed}
      onEditOrder={onEditOrder}
    />
  );
}

