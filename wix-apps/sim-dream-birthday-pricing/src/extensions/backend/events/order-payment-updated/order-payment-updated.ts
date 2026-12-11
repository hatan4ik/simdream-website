import { orders } from '@wix/ecom';
import { forwardSimDreamOrderEvent } from '../../shared/order-webhook-forwarder.ts';

export default orders.onOrderPaymentStatusUpdated(async (event) => {
  const order = event.data?.order;
  if (!order) return;
  const status = String(order.paymentStatus ?? '').toUpperCase();
  if (status === 'PAID') {
    await forwardSimDreamOrderEvent('order_paid', order);
  } else if (status.includes('REFUND')) {
    await forwardSimDreamOrderEvent('order_refunded', order);
  }
});
