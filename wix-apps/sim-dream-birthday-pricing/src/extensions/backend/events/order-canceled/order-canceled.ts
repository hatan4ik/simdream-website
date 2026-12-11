import { orders } from '@wix/ecom';
import { forwardSimDreamOrderEvent } from '../../shared/order-webhook-forwarder.ts';

export default orders.onOrderCanceled(async (event) => {
  const order = event.data?.order;
  if (!order) return;
  await forwardSimDreamOrderEvent('order_canceled', order);
});
