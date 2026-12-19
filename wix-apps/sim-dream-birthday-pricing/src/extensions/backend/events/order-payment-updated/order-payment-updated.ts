import { orders } from '@wix/ecom';
import {
  classifyPaymentStatusEvent,
  forwardSimDreamOrderEvent,
} from '../../shared/order-webhook-forwarder.ts';

export default orders.onOrderPaymentStatusUpdated(async (event) => {
  const order = event.data?.order;
  if (!order) return;
  const eventType = classifyPaymentStatusEvent(order.paymentStatus, order.status);
  if (eventType) {
    await forwardSimDreamOrderEvent(eventType, order);
  }
});
