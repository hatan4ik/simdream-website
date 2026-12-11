import { orders } from '@wix/ecom';
import { forwardSimDreamOrderEvent } from '../../shared/order-webhook-forwarder.ts';

export default orders.onOrderApproved(async (event) => {
  const order = event.data?.order;
  if (!order) return;
  const status = String(order.paymentStatus ?? '').toUpperCase();
  if (status === 'PAID') {
    await forwardSimDreamOrderEvent('order_paid', order);
  }
});
