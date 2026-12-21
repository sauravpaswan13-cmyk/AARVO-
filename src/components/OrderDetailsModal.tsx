import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  BadgeCheck,
  Ban,
  Bike,
  Box,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  FileText,
  Headphones,
  MapPin,
  Package,
  Phone,
  Receipt,
  RefreshCcw,
  RotateCcw,
  ShieldCheck,
  ShoppingCart,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import { Order, OrderItem, OrderReturnRequest } from './OrdersSection';
import { haptics } from '../utils/haptics';

export type ItemTrackingStage =
  | 'Ordered'
  | 'Packed'
  | 'Shipped'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export interface OrderItemTimelineStep {
  label: string;
  timestamp: string;
  detail: string;
  completed: boolean;
}

export interface OrderShippingAddress {
  recipientName?: string;
  phone?: string;
  line1?: string;
  line2?: string;
  landmark?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  fullText: string;
}

export interface OrderPriceBreakdown {
  itemsSubtotal: number;
  deliveryFee: number;
  platformFee: number;
  discount: number;
  taxIncluded: number;
  grandTotal: number;
}

export interface TrackedOrderItem extends OrderItem {
  itemStatus: ItemTrackingStage;
  itemStep: 0 | 1 | 2 | 3 | 4; // 0 = Cancelled, 1 = Ordered, 2 = Packed, 3 = Shipped/OFD, 4 = Delivered
  trackingCode: string;
  trackingUrl?: string;
  carrierName: string;
  updatedAt: string;
  etaText: string;
  itemEvents: OrderItemTimelineStep[];
}

export interface TrackedOrder extends Order {
  items: TrackedOrderItem[];
  source: 'api' | 'local';
  rawStatus?: string;
  shippingAddressDetails?: OrderShippingAddress;
  priceBreakdown?: OrderPriceBreakdown;
  paymentStatus?: string;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  cancelReason?: string;
  cancelledAt?: string;
  returnRequest?: OrderReturnRequest;
}

export interface ReturnOrderPayload {
  type: 'refund' | 'replacement';
  reason: string;
  note: string;
  refundUpiId: string;
}

export interface OrderDetailsModalProps {
  order: TrackedOrder | null;
  isOpen: boolean;
  onClose: () => void;
  onReorder?: (item: OrderItem) => void;
  onReorderAll?: (items: OrderItem[]) => void;
  onShowToast?: (message: string) => void;
  onNavigateToCart?: () => void;
  onTrackRider?: (order: TrackedOrder) => void;
  onCancelOrder?: (order: TrackedOrder, reason: string, note: string) => Promise<void> | void;
  onReturnOrder?: (order: TrackedOrder, payload: ReturnOrderPayload) => Promise<void> | void;
  initialActionPanel?: 'cancel' | 'return' | null;
  customerName?: string;
  customerPhone?: string;
  onOpenSupport?: () => void;
}

const ITEM_STAGE_STEPS = ['Ordered', 'Packed', 'Shipped', 'Delivered'] as const;

const CANCEL_REASONS = [
  'Ordered by mistake',
  'Found a lower price elsewhere',
  'Changed mind / not needed',
  'Wrong delivery address or phone',
  'Expected delivery date is too late',
  'Other',
] as const;

const RETURN_REASONS = [
  'Size or fit issue',
  'Product damaged / defective',
  'Wrong or different item received',
  'Quality not as expected',
  'Item missing from package',
  'No longer needed',
] as const;

export function buildCarrierTrackingUrl(carrier: string, trackingCode: string): string {
  const cleanCode = encodeURIComponent((trackingCode || '').trim());
  const lower = (carrier || '').toLowerCase();

  if (lower.includes('shiprocket')) {
    return `https://shiprocket.co/tracking/${cleanCode}`;
  }
  if (lower.includes('bluedart') || lower.includes('blue dart')) {
    return `https://www.bluedart.com/tracking?trackFor=0&trackNo=${cleanCode}`;
  }
  if (lower.includes('delhivery')) {
    return `https://www.delhivery.com/track-v2/package/${cleanCode}`;
  }
  if (lower.includes('xpressbees')) {
    return `https://www.xpressbees.com/shipment/tracking?awbNo=${cleanCode}`;
  }
  if (lower.includes('ekart')) {
    return `https://ekartlogistics.com/track/${cleanCode}`;
  }
  if (lower.includes('dtdc')) {
    return `https://www.dtdc.in/tracking.asp?strCnno=${cleanCode}`;
  }
  return `https://www.aftership.com/track?num=${cleanCode}`;
}

export function parseShippingAddressText(
  addressText: string,
  customerName?: string,
  customerPhone?: string
): OrderShippingAddress {
  const cleaned = (addressText || 'Registered delivery address').trim();
  const pinMatch = cleaned.match(/(\d{6})/);
  const postalCode = pinMatch ? pinMatch[1] : undefined;

  const withoutPin = cleaned.replace(/[-–,]?\s*\d{6}\s*$/, '').trim();
  const parts = withoutPin
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  let city: string | undefined;
  let state: string | undefined;
  let line1 = cleaned;
  let line2: string | undefined;

  if (parts.length >= 3) {
    city = parts[parts.length - 1];
    line1 = parts[0];
    line2 = parts.slice(1, parts.length - 1).join(', ');
  } else if (parts.length === 2) {
    line1 = parts[0];
    city = parts[1];
  }

  return {
    recipientName: customerName,
    phone: customerPhone,
    line1,
    line2,
    city,
    state,
    postalCode,
    country: 'India',
    fullText: cleaned,
  };
}

export function computePriceBreakdown(order: TrackedOrder): OrderPriceBreakdown {
  if (order.priceBreakdown) {
    return order.priceBreakdown;
  }

  const itemsSubtotal = order.items.reduce(
    (sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1),
    0
  );
  const grandTotal = Number(order.total || itemsSubtotal);
  const delta = grandTotal - itemsSubtotal;
  const deliveryFee = delta > 0 ? delta : 0;
  const discount = delta < 0 ? Math.abs(delta) : 0;
  const taxIncluded = Math.round(grandTotal - grandTotal / 1.18);

  return {
    itemsSubtotal,
    deliveryFee,
    platformFee: 0,
    discount,
    taxIncluded,
    grandTotal,
  };
}

const ModalItemThumb: React.FC<{ src: string; alt: string }> = ({ src, alt }) => {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div className="w-14 h-14 rounded-xl bg-orange-50 dark:bg-[#241B17] border border-orange-200/70 dark:border-stone-800 flex items-center justify-center text-[#FF5722] shrink-0">
        <Package className="w-5 h-5" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-14 h-14 rounded-xl object-cover bg-orange-50/40 dark:bg-[#120E0C] border border-orange-100/80 dark:border-stone-800 shrink-0"
    />
  );
};

export const OrderDetailsModal: React.FC<OrderDetailsModalProps> = ({
  order,
  isOpen,
  onClose,
  onReorder,
  onReorderAll,
  onShowToast,
  onNavigateToCart,
  onTrackRider,
  onCancelOrder,
  onReturnOrder,
  initialActionPanel = null,
  customerName = 'AARVO Customer',
  customerPhone = '',
  onOpenSupport,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});
  const [reorderedAll, setReorderedAll] = useState(false);

  const [activeActionPanel, setActiveActionPanel] = useState<'cancel' | 'return' | null>(null);
  const [cancelReason, setCancelReason] = useState<string>(CANCEL_REASONS[0]);
  const [cancelNote, setCancelNote] = useState('');
  const [isSubmittingCancel, setIsSubmittingCancel] = useState(false);

  const [returnType, setReturnType] = useState<'refund' | 'replacement'>('refund');
  const [returnReason, setReturnReason] = useState<string>(RETURN_REASONS[0]);
  const [returnNote, setReturnNote] = useState('');
  const [refundUpiId, setRefundUpiId] = useState('');
  const [returnError, setReturnError] = useState<string | null>(null);
  const [isSubmittingReturn, setIsSubmittingReturn] = useState(false);

  const actionPanelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setExpandedItems({});
    setReorderedAll(false);
    setCopiedKey(null);
    setActiveActionPanel(isOpen ? initialActionPanel : null);
    setCancelReason(CANCEL_REASONS[0]);
    setCancelNote('');
    setReturnType('refund');
    setReturnReason(RETURN_REASONS[0]);
    setReturnNote('');
    setRefundUpiId('');
    setReturnError(null);
  }, [order?.id, isOpen, initialActionPanel]);

  useEffect(() => {
    if (activeActionPanel && actionPanelRef.current) {
      const timer = window.setTimeout(() => {
        actionPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [activeActionPanel]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        haptics.light();
        onClose();
      }
    };

    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !order || typeof document === 'undefined') return null;

  const isCodOrder =
    order.paymentMethod.toLowerCase().includes('cod') ||
    order.paymentMethod.toLowerCase().includes('cash') ||
    (order.paymentStatus || '').toUpperCase().includes('COD');

  const canCancelOrder = order.status === 'Processing';
  const canReturnOrder = order.status === 'Delivered' && !order.returnRequest;

  const openActionPanel = (panel: 'cancel' | 'return') => {
    haptics.selection();
    setReturnError(null);
    setActiveActionPanel((prev) => (prev === panel ? null : panel));
  };

  const handleConfirmCancel = async () => {
    if (!onCancelOrder) {
      notify(`Cancellation requested for Order #${order.id}`);
      setActiveActionPanel(null);
      return;
    }
    setIsSubmittingCancel(true);
    try {
      await onCancelOrder(order, cancelReason, cancelNote.trim());
      haptics.saved();
      setActiveActionPanel(null);
    } finally {
      setIsSubmittingCancel(false);
    }
  };

  const handleConfirmReturn = async () => {
    if (returnType === 'refund' && isCodOrder) {
      const cleanedUpi = refundUpiId.trim();
      if (!cleanedUpi || !cleanedUpi.includes('@')) {
        setReturnError('Please enter a valid UPI ID (e.g. name@upi) to receive your refund.');
        return;
      }
    }
    setReturnError(null);

    if (!onReturnOrder) {
      notify(`${returnType === 'replacement' ? 'Replacement' : 'Return'} request noted for Order #${order.id}`);
      setActiveActionPanel(null);
      return;
    }

    setIsSubmittingReturn(true);
    try {
      await onReturnOrder(order, {
        type: returnType,
        reason: returnReason,
        note: returnNote.trim(),
        refundUpiId: returnType === 'refund' && isCodOrder ? refundUpiId.trim() : '',
      });
      haptics.saved();
      setActiveActionPanel(null);
    } finally {
      setIsSubmittingReturn(false);
    }
  };

  const notify = (msg: string) => {
    if (onShowToast) onShowToast(msg);
  };

  const copyValue = (key: string, value: string, label: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(value);
    }
    haptics.saved();
    setCopiedKey(key);
    notify(`${label} copied`);
    setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 2000);
  };

  const totalUnits = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const breakdown = computePriceBreakdown(order);
  const shipping =
    order.shippingAddressDetails ||
    parseShippingAddressText(order.deliveryAddress, customerName, customerPhone);

  const handleReorderAll = () => {
    if (onReorderAll) {
      onReorderAll(order.items);
    } else if (onReorder) {
      haptics.addToCart();
      order.items.forEach((item) => onReorder(item));
      notify(`Added ${totalUnits} item(s) from ${order.id} to cart`);
    }
    setReorderedAll(true);
    setTimeout(() => setReorderedAll(false), 2400);
  };

  const handleDownloadInvoice = () => {
    haptics.subtle();
    const lines = [
      `AARVO MARKETPLACE — ORDER RECEIPT`,
      `==================================================`,
      `Order ID       : ${order.id}`,
      `Order Date     : ${order.date}`,
      `Status         : ${order.status}`,
      `Payment Method : ${order.paymentMethod}`,
      order.gatewayPaymentId ? `Payment Ref    : ${order.gatewayPaymentId}` : '',
      ``,
      `SHIPPING ADDRESS`,
      `----------------`,
      `Recipient : ${shipping.recipientName || customerName}`,
      `Phone     : ${shipping.phone || customerPhone}`,
      `Address   : ${shipping.fullText}`,
      ``,
      `ITEMS & INDIVIDUAL TRACKING`,
      `---------------------------`,
      ...order.items.map(
        (it, i) =>
          `${i + 1}. ${it.name} (${it.category})\n   Qty: ${it.quantity} x INR ${it.price.toLocaleString('en-IN')} = INR ${(
            it.price * it.quantity
          ).toLocaleString('en-IN')}\n   Status: ${it.itemStatus} | Carrier: ${it.carrierName} | AWB: ${it.trackingCode}\n   Track: ${
            it.trackingUrl || buildCarrierTrackingUrl(it.carrierName, it.trackingCode)
          }`
      ),
      ``,
      `PRICE BREAKDOWN`,
      `---------------`,
      `Items Subtotal : INR ${breakdown.itemsSubtotal.toLocaleString('en-IN')}`,
      `Delivery Fee   : ${breakdown.deliveryFee === 0 ? 'Included' : `INR ${breakdown.deliveryFee.toLocaleString('en-IN')}`}`,
      breakdown.platformFee > 0 ? `Platform Fee   : INR ${breakdown.platformFee.toLocaleString('en-IN')}` : '',
      breakdown.discount > 0 ? `Discount       : -INR ${breakdown.discount.toLocaleString('en-IN')}` : '',
      `GST (Included) : INR ${breakdown.taxIncluded.toLocaleString('en-IN')}`,
      `Grand Total    : INR ${breakdown.grandTotal.toLocaleString('en-IN')}`,
    ].filter(Boolean);

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `aarvo-receipt-${order.id}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    notify(`Receipt downloaded for ${order.id}`);
  };

  const paymentBadgeText = (() => {
    const ps = (order.paymentStatus || '').toUpperCase();
    if (order.status === 'Cancelled' || ps === 'FAILED' || ps === 'COD_CANCELLED') {
      return ps === 'REFUNDED' ? 'Refunded' : 'Cancelled';
    }
    if (ps === 'COD_PENDING' || order.paymentMethod.toLowerCase().includes('cod')) {
      return 'Pay on Delivery';
    }
    if (ps === 'CREATED') return 'Payment Pending';
    return 'Verified & Paid';
  })();

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-details-modal-title"
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      {/* Backdrop */}
      <div
        onClick={() => {
          haptics.light();
          onClose();
        }}
        className="fixed inset-0 bg-black/65 backdrop-blur-xs transition-opacity"
      />

      {/* Modal Sheet */}
      <div className="relative w-full max-w-2xl max-h-[90dvh] bg-[#FFFDF9] dark:bg-[#14100E] text-slate-900 dark:text-slate-100 rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col z-10 overflow-hidden border border-orange-100 dark:border-stone-800">
        {/* Sticky Header */}
        <div className="sticky top-0 z-20 flex items-center justify-between gap-3 px-5 py-4 bg-white/95 dark:bg-[#181311]/95 backdrop-blur-md border-b border-orange-100 dark:border-stone-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-orange-50 dark:bg-[#241B17] border border-orange-200/70 dark:border-stone-700 text-[#FF5722] dark:text-[#FF8A65] flex items-center justify-center shrink-0">
              <Receipt className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2
                  id="order-details-modal-title"
                  className="font-mono font-bold text-sm sm:text-base text-slate-900 dark:text-white tabular-nums truncate"
                >
                  Order #{order.id}
                </h2>
                <button
                  type="button"
                  onClick={() => copyValue('order-id', order.id, 'Order ID')}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FF5722] dark:text-[#FF8A65] hover:underline cursor-pointer whitespace-nowrap"
                >
                  {copiedKey === 'order-id' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey === 'order-id' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums truncate">
                Placed {order.date} &middot; {totalUnits} {totalUnits === 1 ? 'unit' : 'units'} &middot; {order.status}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              haptics.light();
              onClose();
            }}
            aria-label="Close order details"
            className="p-2 rounded-xl bg-orange-50/70 hover:bg-orange-100 dark:bg-[#241B17] dark:hover:bg-[#30241E] text-slate-600 dark:text-slate-300 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#FF5722]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {/* 1. Fulfillment Summary & Live Tracking Action */}
          <div className="p-4 rounded-2xl bg-white dark:bg-[#181311] border border-orange-100 dark:border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2">
                {order.status === 'Delivered' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : order.status === 'Cancelled' ? (
                  <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                ) : order.status === 'Shipped' ? (
                  <Truck className="w-4 h-4 text-[#FF5722] dark:text-[#FF8A65] shrink-0" />
                ) : (
                  <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                )}
                <span className="font-display font-bold text-sm text-slate-900 dark:text-white">
                  {order.status === 'Delivered'
                    ? 'Delivered'
                    : order.status === 'Cancelled'
                    ? 'Order Cancelled'
                    : order.status === 'Shipped'
                    ? 'In Transit · Out for Delivery'
                    : 'Processing Order'}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {order.cancelReason ? `Reason: ${order.cancelReason}` : order.estimatedDelivery}
              </p>
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                Primary Carrier: {order.carrier.replace(/&bull;/g, '·')} &middot; AWB {order.trackingNumber}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap shrink-0">
              {order.status !== 'Cancelled' && onTrackRider && (
                <button
                  type="button"
                  onClick={() => {
                    haptics.selection();
                    onTrackRider(order);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#FF5722] hover:bg-[#E64A19] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Bike className="w-4 h-4" />
                  <span>Live Rider Map</span>
                </button>
              )}

              {canCancelOrder && (
                <button
                  type="button"
                  onClick={() => openActionPanel('cancel')}
                  className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-950/60 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>Cancel Order</span>
                </button>
              )}

              {canReturnOrder && (
                <button
                  type="button"
                  onClick={() => openActionPanel('return')}
                  className="px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/40 dark:hover:bg-sky-950/60 border border-sky-200 dark:border-sky-900/60 text-sky-700 dark:text-sky-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RefreshCcw className="w-3.5 h-3.5" />
                  <span>Return / Replace</span>
                </button>
              )}
            </div>
          </div>

          {/* Cancelled Confirmation Banner */}
          {order.status === 'Cancelled' && (
            <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 space-y-1.5">
              <div className="flex items-center gap-2 text-rose-800 dark:text-rose-200">
                <XCircle className="w-4 h-4 shrink-0" />
                <h3 className="font-display font-bold text-sm">Order Cancelled</h3>
                {order.cancelledAt && (
                  <span className="text-[11px] font-mono text-rose-600/80 dark:text-rose-300/80 ml-auto">
                    {order.cancelledAt}
                  </span>
                )}
              </div>
              {order.cancelReason && (
                <p className="text-xs text-rose-700 dark:text-rose-300">
                  Reason: <span className="font-semibold">{order.cancelReason}</span>
                </p>
              )}
              <p className="text-xs text-rose-700/90 dark:text-rose-200/90 leading-relaxed">
                {isCodOrder
                  ? 'Since this was a Cash on Delivery order, ₹0 has been charged.'
                  : `100% refund of ₹${breakdown.grandTotal.toLocaleString('en-IN')} has been initiated to your original payment method (${order.paymentMethod}) and reflects within 3–5 business days.`}
              </p>
            </div>
          )}

          {/* Return / Replacement Active Status Banner */}
          {order.returnRequest && (
            <div className="p-4 rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900/60 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-sky-900 dark:text-sky-200">
                  <RefreshCcw className="w-4 h-4 shrink-0 text-sky-600 dark:text-sky-400" />
                  <h3 className="font-display font-bold text-sm">
                    {order.returnRequest.type === 'replacement' ? 'Replacement Requested' : 'Return & Refund Requested'}
                  </h3>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-white dark:bg-sky-950 border border-sky-200 dark:border-sky-800 text-[11px] font-mono font-bold text-sky-700 dark:text-sky-300">
                  {order.returnRequest.requestId}
                </span>
              </div>
              <div className="text-xs text-sky-800 dark:text-sky-200/90 space-y-1">
                <p>
                  Status: <span className="font-semibold">{order.returnRequest.status}</span> &middot; Requested on{' '}
                  <span className="tabular-nums">{order.returnRequest.requestedAt}</span>
                </p>
                <p>
                  Reason: <span className="font-semibold">{order.returnRequest.reason}</span>
                </p>
                {order.returnRequest.note && (
                  <p className="text-sky-700/90 dark:text-sky-300/90">Note: {order.returnRequest.note}</p>
                )}
                <p className="leading-relaxed pt-1">
                  {order.returnRequest.type === 'replacement'
                    ? 'Our pickup partner will collect this item within 48 hours and dispatch a fresh replacement right after doorstep quality check.'
                    : order.returnRequest.refundUpiId
                    ? `Free doorstep pickup within 48 hours. 100% refund of ₹${breakdown.grandTotal.toLocaleString('en-IN')} will be credited to UPI ID ${order.returnRequest.refundUpiId} within 3–5 business days after pickup QC.`
                    : `Free doorstep pickup within 48 hours. 100% refund of ₹${breakdown.grandTotal.toLocaleString('en-IN')} will be credited to your original payment method (${order.paymentMethod}) within 3–5 business days after pickup QC.`}
                </p>
              </div>
            </div>
          )}

          {/* Inline Cancel Order Form */}
          {activeActionPanel === 'cancel' && canCancelOrder && (
            <div
              ref={actionPanelRef}
              className="p-4 rounded-2xl bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200 dark:border-rose-900/60 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 mt-0.5 shrink-0" />
                  <div>
                    <h3 className="font-display font-bold text-sm text-rose-900 dark:text-rose-100">
                      Cancel Order #{order.id}
                    </h3>
                    <p className="text-xs text-rose-700 dark:text-rose-300">
                      ₹0 cancellation fee before dispatch. Choose a reason below to cancel instantly.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveActionPanel(null)}
                  aria-label="Close cancel form"
                  className="p-1 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-900/40 text-rose-700 dark:text-rose-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {CANCEL_REASONS.map((reason) => {
                  const selected = cancelReason === reason;
                  return (
                    <button
                      key={reason}
                      type="button"
                      onClick={() => {
                        haptics.selection();
                        setCancelReason(reason);
                      }}
                      className={`px-3 py-2 rounded-xl text-left text-xs font-medium border transition-colors cursor-pointer flex items-center gap-2 ${
                        selected
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-white dark:bg-[#181311] text-slate-700 dark:text-slate-200 border-rose-200/80 dark:border-stone-700 hover:border-rose-400'
                      }`}
                    >
                      <span
                        className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                          selected ? 'border-white bg-white/20' : 'border-slate-300 dark:border-stone-600'
                        }`}
                      >
                        {selected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                      <span className="leading-tight">{reason}</span>
                    </button>
                  );
                })}
              </div>

              <textarea
                rows={2}
                value={cancelNote}
                onChange={(e) => setCancelNote(e.target.value)}
                placeholder="Additional note (optional)..."
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#120E0C] border border-rose-200/80 dark:border-stone-700 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-hidden focus:border-rose-500 resize-none"
              />

              <div className="p-2.5 rounded-xl bg-white/80 dark:bg-[#181311] border border-rose-200/70 dark:border-stone-800 text-[11px] text-slate-600 dark:text-slate-300">
                {isCodOrder ? (
                  <span>
                    <strong className="text-slate-900 dark:text-white">Cash on Delivery:</strong> ₹0 will be charged upon cancellation.
                  </span>
                ) : (
                  <span>
                    <strong className="text-slate-900 dark:text-white">100% Refund Guarantee:</strong> ₹{breakdown.grandTotal.toLocaleString('en-IN')} will be refunded to {order.paymentMethod} in 3–5 business days.
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setActiveActionPanel(null)}
                  className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#181311] border border-slate-200 dark:border-stone-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Keep Order
                </button>
                <button
                  type="button"
                  disabled={isSubmittingCancel}
                  onClick={handleConfirmCancel}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>{isSubmittingCancel ? 'Cancelling...' : 'Confirm Cancellation'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Inline Return / Replacement Form */}
          {activeActionPanel === 'return' && canReturnOrder && (
            <div
              ref={actionPanelRef}
              className="p-4 rounded-2xl bg-sky-50/70 dark:bg-sky-950/25 border border-sky-200 dark:border-sky-900/60 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <RefreshCcw className="w-4 h-4 text-sky-600 dark:text-sky-400 mt-0.5 shrink-0" />
                  <div>
                    <h3 className="font-display font-bold text-sm text-sky-950 dark:text-sky-100">
                      7-Day Easy Return &amp; Replacement
                    </h3>
                    <p className="text-xs text-sky-800 dark:text-sky-300">
                      Free doorstep pickup from your delivery address. Choose refund or replacement.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveActionPanel(null)}
                  aria-label="Close return form"
                  className="p-1 rounded-lg hover:bg-sky-100 dark:hover:bg-sky-900/40 text-sky-700 dark:text-sky-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Refund vs Replacement Toggle */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    haptics.selection();
                    setReturnType('refund');
                    setReturnError(null);
                  }}
                  className={`py-2 px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    returnType === 'refund'
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-white dark:bg-[#181311] text-slate-700 dark:text-slate-200 border-sky-200/80 dark:border-stone-700'
                  }`}
                >
                  Return for Refund
                </button>
                <button
                  type="button"
                  onClick={() => {
                    haptics.selection();
                    setReturnType('replacement');
                    setReturnError(null);
                  }}
                  className={`py-2 px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    returnType === 'replacement'
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-white dark:bg-[#181311] text-slate-700 dark:text-slate-200 border-sky-200/80 dark:border-stone-700'
                  }`}
                >
                  Free Replacement
                </button>
              </div>

              {/* Reason Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {RETURN_REASONS.map((reason) => {
                  const selected = returnReason === reason;
                  return (
                    <button
                      key={reason}
                      type="button"
                      onClick={() => {
                        haptics.selection();
                        setReturnReason(reason);
                      }}
                      className={`px-3 py-2 rounded-xl text-left text-xs font-medium border transition-colors cursor-pointer flex items-center gap-2 ${
                        selected
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-white dark:bg-[#181311] text-slate-700 dark:text-slate-200 border-sky-200/80 dark:border-stone-700 hover:border-sky-400'
                      }`}
                    >
                      <span
                        className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                          selected ? 'border-white bg-white/20' : 'border-slate-300 dark:border-stone-600'
                        }`}
                      >
                        {selected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                      <span className="leading-tight">{reason}</span>
                    </button>
                  );
                })}
              </div>

              {/* Refund Destination */}
              {returnType === 'refund' && (
                isCodOrder ? (
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-sky-900 dark:text-sky-200 block">
                      UPI ID for Instant Refund (Cash on Delivery order)
                    </label>
                    <input
                      type="text"
                      value={refundUpiId}
                      onChange={(e) => {
                        setRefundUpiId(e.target.value);
                        if (returnError) setReturnError(null);
                      }}
                      placeholder="e.g. yourname@okaxis or 9876543210@ybl"
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#120E0C] border border-sky-200/80 dark:border-stone-700 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-hidden focus:border-sky-500"
                    />
                  </div>
                ) : (
                  <div className="p-2.5 rounded-xl bg-white/80 dark:bg-[#181311] border border-sky-200/70 dark:border-stone-800 text-[11px] text-slate-600 dark:text-slate-300">
                    <strong className="text-slate-900 dark:text-white">Refund Destination:</strong> ₹{breakdown.grandTotal.toLocaleString('en-IN')} back to your original payment method ({order.paymentMethod}) within 3–5 business days after pickup quality check.
                  </div>
                )
              )}

              {/* Pickup Address Summary */}
              <div className="p-2.5 rounded-xl bg-white/80 dark:bg-[#181311] border border-sky-200/70 dark:border-stone-800 text-[11px] text-slate-600 dark:text-slate-300 flex items-start gap-2">
                <MapPin className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-900 dark:text-white">Pickup Address:</strong> {shipping.fullText}
                </span>
              </div>

              <textarea
                rows={2}
                value={returnNote}
                onChange={(e) => setReturnNote(e.target.value)}
                placeholder="Describe issue briefly (optional)..."
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#120E0C] border border-sky-200/80 dark:border-stone-700 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-hidden focus:border-sky-500 resize-none"
              />

              {returnError && (
                <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{returnError}</p>
              )}

              <div className="flex items-center gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setActiveActionPanel(null)}
                  className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#181311] border border-slate-200 dark:border-stone-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSubmittingReturn}
                  onClick={handleConfirmReturn}
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <RefreshCcw className="w-3.5 h-3.5" />
                  <span>
                    {isSubmittingReturn
                      ? 'Submitting...'
                      : returnType === 'replacement'
                      ? 'Request Free Replacement'
                      : 'Submit Return Request'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* 2. Full Shipping Address */}
          <div className="p-4 rounded-2xl bg-white dark:bg-[#181311] border border-orange-100 dark:border-stone-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#FF5722] dark:text-[#FF8A65] shrink-0" />
                <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                  Shipping Address
                </h3>
              </div>

              <button
                type="button"
                onClick={() =>
                  copyValue(
                    'shipping-address',
                    `${shipping.recipientName || customerName}, ${shipping.fullText}${
                      shipping.phone ? `, Phone: ${shipping.phone}` : ''
                    }`,
                    'Shipping address'
                  )
                }
                className="px-2.5 py-1 rounded-lg bg-orange-50/80 hover:bg-orange-100 dark:bg-[#241B17] dark:hover:bg-[#30241E] text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedKey === 'shipping-address' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                <span>{copiedKey === 'shipping-address' ? 'Copied' : 'Copy Address'}</span>
              </button>
            </div>

            <div className="pl-6 space-y-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-slate-900 dark:text-white text-sm">
                  {shipping.recipientName || customerName}
                </span>
                {(shipping.phone || customerPhone) && (
                  <>
                    <span aria-hidden="true" className="text-slate-400">&middot;</span>
                    <span className="inline-flex items-center gap-1 font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                      <Phone className="w-3 h-3 text-slate-400" />
                      {shipping.phone || customerPhone}
                    </span>
                  </>
                )}
              </div>

              {shipping.line1 && shipping.line1 !== shipping.fullText ? (
                <div className="space-y-0.5">
                  <p>{shipping.line1}</p>
                  {shipping.line2 && <p>{shipping.line2}</p>}
                  {shipping.landmark && <p className="text-slate-500 dark:text-slate-400">Landmark: {shipping.landmark}</p>}
                  <p className="tabular-nums">
                    {[shipping.city, shipping.state, shipping.postalCode].filter(Boolean).join(', ')}
                    {shipping.country ? ` · ${shipping.country}` : ''}
                  </p>
                </div>
              ) : (
                <p>{shipping.fullText}</p>
              )}
            </div>
          </div>

          {/* 3. Items & Individual Tracking Links */}
          <div className="rounded-2xl bg-white dark:bg-[#181311] border border-orange-100 dark:border-stone-800 overflow-hidden">
            <div className="px-4 py-3 bg-[#FFF8F2] dark:bg-[#1F1713] border-b border-orange-100 dark:border-stone-800 flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                  Items &amp; Individual Tracking ({order.items.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {totalUnits} {totalUnits === 1 ? 'item' : 'items'} in this order
                </p>
              </div>

              {(onReorderAll || onReorder) && (
                <button
                  type="button"
                  onClick={handleReorderAll}
                  className="px-3 py-1.5 rounded-xl bg-orange-50 hover:bg-[#FF5722] text-[#FF5722] hover:text-white dark:bg-[#241B17] dark:text-[#FF8A65] dark:hover:bg-[#FF5722] dark:hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Buy All Again</span>
                </button>
              )}
            </div>

            <div className="divide-y divide-orange-100/80 dark:divide-stone-800">
              {order.items.map((item, idx) => {
                const trackUrl =
                  item.trackingUrl || buildCarrierTrackingUrl(item.carrierName, item.trackingCode);
                const itemKey = `${order.id}-${item.id}-${idx}`;
                const showItemTimeline = !!expandedItems[itemKey];
                const lineTotal = item.price * item.quantity;

                return (
                  <div key={itemKey} className="p-4 space-y-3">
                    {/* Product Info Row */}
                    <div className="flex items-start gap-3">
                      <ModalItemThumb src={item.image} alt={item.name} />

                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums truncate">
                              {item.category} &middot; Qty {item.quantity} &times; ₹{item.price.toLocaleString('en-IN')}
                            </p>
                            <h4 className="font-semibold text-sm text-slate-900 dark:text-slate-100 leading-snug">
                              {item.name}
                            </h4>
                          </div>
                          <span className="font-bold text-sm text-slate-900 dark:text-white tabular-nums shrink-0">
                            ₹{lineTotal.toLocaleString('en-IN')}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 flex-wrap">
                          <span
                            className={`font-semibold ${
                              item.itemStatus === 'Delivered'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : item.itemStatus === 'Cancelled'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-[#FF5722] dark:text-[#FF8A65]'
                            }`}
                          >
                            {item.itemStatus}
                          </span>
                          <span aria-hidden="true" className="text-slate-400">&middot;</span>
                          <span className="text-slate-500 dark:text-slate-400">{item.etaText}</span>
                        </div>
                      </div>
                    </div>

                    {/* Compact 4-stage Indicator */}
                    {item.itemStatus !== 'Cancelled' && (
                      <div className="grid grid-cols-4 gap-1 pt-0.5">
                        {ITEM_STAGE_STEPS.map((stageLabel, sIdx) => {
                          const stepNum = sIdx + 1;
                          const reached = item.itemStep >= stepNum;
                          return (
                            <div key={stageLabel} className="space-y-1">
                              <div
                                className={`h-1.5 rounded-full ${
                                  reached
                                    ? item.itemStep >= 4
                                      ? 'bg-emerald-600 dark:bg-emerald-500'
                                      : 'bg-[#FF5722]'
                                    : 'bg-slate-100 dark:bg-stone-800'
                                }`}
                              />
                              <div className="flex items-center gap-1 min-w-0">
                                {stepNum === 1 && <Box className={`w-3 h-3 shrink-0 ${reached ? 'text-[#FF5722]' : 'text-slate-300 dark:text-stone-600'}`} />}
                                {stepNum === 2 && <Package className={`w-3 h-3 shrink-0 ${reached ? 'text-[#FF5722]' : 'text-slate-300 dark:text-stone-600'}`} />}
                                {stepNum === 3 && <Truck className={`w-3 h-3 shrink-0 ${reached ? 'text-[#FF5722]' : 'text-slate-300 dark:text-stone-600'}`} />}
                                {stepNum === 4 && <CheckCircle2 className={`w-3 h-3 shrink-0 ${reached ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-300 dark:text-stone-600'}`} />}
                                <span
                                  className={`text-[11px] truncate ${
                                    reached
                                      ? 'font-semibold text-slate-800 dark:text-slate-200'
                                      : 'text-slate-400 dark:text-stone-500'
                                  }`}
                                >
                                  {stageLabel}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Individual Item Tracking Link Bar */}
                    <div className="p-3 rounded-xl bg-[#FFFDF9] dark:bg-[#120E0C] border border-orange-100/90 dark:border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {item.carrierName}
                        </p>
                        <div className="flex items-center gap-2 text-xs font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                          <span className="truncate">AWB: {item.trackingCode}</span>
                          <button
                            type="button"
                            onClick={() => copyValue(`awb-${itemKey}`, item.trackingCode, 'Tracking code')}
                            className="inline-flex items-center gap-1 text-[#FF5722] dark:text-[#FF8A65] font-sans font-semibold hover:underline cursor-pointer whitespace-nowrap"
                          >
                            {copiedKey === `awb-${itemKey}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                            <span>{copiedKey === `awb-${itemKey}` ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap shrink-0">
                        <a
                          href={trackUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-lg bg-[#FF5722] hover:bg-[#E64A19] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          <span>Track Package</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>

                        <button
                          type="button"
                          onClick={() => {
                            haptics.selection();
                            setExpandedItems((prev) => ({ ...prev, [itemKey]: !prev[itemKey] }));
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-orange-50/80 hover:bg-orange-100 dark:bg-[#241B17] dark:hover:bg-[#30241E] text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <span>{showItemTimeline ? 'Hide Log' : 'Checkpoints'}</span>
                          {showItemTimeline ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>

                        {onReorder && (
                          <button
                            type="button"
                            onClick={() => {
                              haptics.addToCart();
                              onReorder(item);
                              notify(`Added ${item.name} to cart`);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#181311] border border-orange-200/80 dark:border-stone-700 hover:bg-orange-50 dark:hover:bg-[#241B17] text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Buy Again</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Expandable Item Checkpoints */}
                    {showItemTimeline && (
                      <div className="pl-2 space-y-2 pt-1">
                        {item.itemEvents.map((ev, eIdx) => (
                          <div key={eIdx} className="flex items-start justify-between gap-3 text-xs">
                            <div className="flex items-start gap-2 min-w-0">
                              <CheckCircle2
                                className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                                  ev.completed
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-slate-300 dark:text-stone-600'
                                }`}
                              />
                              <div className="min-w-0">
                                <p
                                  className={`font-semibold ${
                                    ev.completed
                                      ? 'text-slate-800 dark:text-slate-100'
                                      : 'text-slate-400 dark:text-stone-500'
                                  }`}
                                >
                                  {ev.label}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                  {ev.detail}
                                </p>
                              </div>
                            </div>
                            <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                              {ev.timestamp}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 4. Itemized Price Breakdown & Payment Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
            {/* Itemized Price Breakdown */}
            <div className="p-4 rounded-2xl bg-white dark:bg-[#181311] border border-orange-100 dark:border-stone-800 space-y-3 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-[#FF5722] dark:text-[#FF8A65] shrink-0" />
                  <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                    Itemized Price Breakdown
                  </h3>
                </div>

                {/* Line Items */}
                <div className="space-y-1.5 pb-2.5 border-b border-orange-100/80 dark:border-stone-800 text-xs">
                  {order.items.map((item, idx) => (
                    <div
                      key={`${item.id}-${idx}`}
                      className="flex items-start justify-between gap-3 text-slate-600 dark:text-slate-300"
                    >
                      <span className="truncate">
                        {item.name} <span className="text-slate-400 tabular-nums">&times; {item.quantity}</span>
                      </span>
                      <span className="font-medium text-slate-900 dark:text-slate-100 tabular-nums shrink-0">
                        ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Fee & Tax Summary */}
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                    <span>Items Subtotal ({totalUnits} {totalUnits === 1 ? 'unit' : 'units'})</span>
                    <span className="tabular-nums text-slate-800 dark:text-slate-200 font-medium">
                      ₹{breakdown.itemsSubtotal.toLocaleString('en-IN')}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                    <span>Delivery &amp; Shipping</span>
                    <span className="tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                      {breakdown.deliveryFee === 0
                        ? 'Included'
                        : `₹${breakdown.deliveryFee.toLocaleString('en-IN')}`}
                    </span>
                  </div>

                  {breakdown.platformFee > 0 && (
                    <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                      <span>Platform &amp; Handling Fee</span>
                      <span className="tabular-nums text-slate-800 dark:text-slate-200 font-medium">
                        ₹{breakdown.platformFee.toLocaleString('en-IN')}
                      </span>
                    </div>
                  )}

                  {breakdown.discount > 0 && (
                    <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400">
                      <span>Discount Applied</span>
                      <span className="tabular-nums font-semibold">
                        −₹{breakdown.discount.toLocaleString('en-IN')}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                    <span>Estimated GST (18% Included)</span>
                    <span className="tabular-nums">
                      ₹{breakdown.taxIncluded.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-orange-100 dark:border-stone-800 flex items-center justify-between">
                <span className="font-display font-bold text-sm text-slate-900 dark:text-white">
                  {order.status === 'Cancelled' ? 'Order Value' : 'Grand Total'}
                </span>
                <span className="font-display font-bold text-base text-[#FF5722] dark:text-[#FF8A65] tabular-nums">
                  ₹{breakdown.grandTotal.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {/* Payment & Timeline Info */}
            <div className="p-4 rounded-2xl bg-white dark:bg-[#181311] border border-orange-100 dark:border-stone-800 space-y-4">
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-[#FF5722] dark:text-[#FF8A65] shrink-0" />
                  <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                    Payment Details
                  </h3>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-400">
                    <span>Method</span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100 text-right">
                      {order.paymentMethod}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-400">
                    <span>Status</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>{paymentBadgeText}</span>
                    </span>
                  </div>
                  {order.gatewayPaymentId && (
                    <div className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-400">
                      <span>Transaction ID</span>
                      <span className="font-mono text-[11px] text-slate-800 dark:text-slate-200 tabular-nums truncate">
                        {order.gatewayPaymentId}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Order Activity Timeline */}
              {order.timeline && order.timeline.length > 0 && (
                <div className="pt-3 border-t border-orange-100 dark:border-stone-800 space-y-2">
                  <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Order Activity Log
                  </h4>
                  <div className="space-y-2">
                    {order.timeline.map((event, idx) => (
                      <div key={idx} className="flex items-start justify-between gap-2 text-xs">
                        <div className="flex items-start gap-2 min-w-0">
                          <CheckCircle2
                            className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                              event.completed
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-300 dark:text-stone-600'
                            }`}
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800 dark:text-slate-200 leading-tight">
                              {event.status}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
                              {event.description}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                          {event.time}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 5. Buyer Trust, Cancellation & Return Policies */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-50/70 via-white to-orange-50/40 dark:from-emerald-950/20 dark:via-[#181311] dark:to-[#1F1713] border border-emerald-200/70 dark:border-emerald-900/40 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                  AARVO Buyer Protection &amp; Policies
                </h3>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                100% Safe
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/85 dark:bg-[#14100E]/80 border border-emerald-100/80 dark:border-stone-800">
                <RefreshCcw className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white leading-tight">
                    7-Day Easy Return &amp; Replacement
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                    Return or replace damaged, wrong, or disliked items within 7 days of delivery.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/85 dark:bg-[#14100E]/80 border border-emerald-100/80 dark:border-stone-800">
                <Ban className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white leading-tight">
                    ₹0 Free Cancellation
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                    Ordered by mistake? Cancel anytime before dispatch with zero cancellation fee.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/85 dark:bg-[#14100E]/80 border border-emerald-100/80 dark:border-stone-800">
                <CreditCard className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white leading-tight">
                    100% Refund Guarantee
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                    Full refund within 3–5 business days to your original payment source or UPI ID.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/85 dark:bg-[#14100E]/80 border border-emerald-100/80 dark:border-stone-800">
                <BadgeCheck className="w-4 h-4 text-[#FF5722] dark:text-[#FF8A65] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white leading-tight">
                    Authentic &amp; Verified Sellers
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                    GST-verified merchants, doorstep OTP quality check &amp; safe reverse pickup.
                  </p>
                </div>
              </div>
            </div>

            {onOpenSupport && (
              <button
                type="button"
                onClick={() => {
                  haptics.light();
                  onClose();
                  onOpenSupport();
                }}
                className="w-full py-2 px-3 rounded-xl bg-emerald-600/10 hover:bg-emerald-600/20 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Headphones className="w-3.5 h-3.5" />
                <span>24&times;7 Support &amp; Report an Issue</span>
              </button>
            )}
          </div>
        </div>

        {/* Sticky Footer Actions */}
        <div className="sticky bottom-0 z-20 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] bg-white/95 dark:bg-[#181311]/95 backdrop-blur-md border-t border-orange-100 dark:border-stone-800 space-y-2">
          {(onReorderAll || onReorder) && (
            <button
              type="button"
              onClick={handleReorderAll}
              className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer ${
                reorderedAll
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#FF5722] hover:bg-[#E64A19] text-white'
              }`}
            >
              {reorderedAll ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Added {totalUnits} {totalUnits === 1 ? 'Item' : 'Items'} to Cart</span>
                </>
              ) : (
                <>
                  <RotateCcw className="w-4 h-4" />
                  <ShoppingCart className="w-4 h-4" />
                  <span>
                    Reorder Entire Order ({totalUnits} {totalUnits === 1 ? 'item' : 'items'} · ₹{breakdown.grandTotal.toLocaleString('en-IN')})
                  </span>
                </>
              )}
            </button>
          )}

          <div className="flex items-center gap-2 flex-wrap">
            {canCancelOrder && (
              <button
                type="button"
                onClick={() => openActionPanel('cancel')}
                className="flex-1 py-2 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-950/60 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Ban className="w-3.5 h-3.5" />
                <span>Cancel Order</span>
              </button>
            )}

            {canReturnOrder && (
              <button
                type="button"
                onClick={() => openActionPanel('return')}
                className="flex-1 py-2 px-3 rounded-xl bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/40 dark:hover:bg-sky-950/60 border border-sky-200 dark:border-sky-900/60 text-sky-700 dark:text-sky-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCcw className="w-3.5 h-3.5" />
                <span>Return / Replace</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleDownloadInvoice}
              className="flex-1 py-2 px-3 rounded-xl bg-orange-50/80 hover:bg-orange-100 dark:bg-[#241B17] dark:hover:bg-[#30241E] text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5 text-[#FF5722] dark:text-[#FF8A65]" />
              <span>Receipt</span>
            </button>

            {onNavigateToCart && (
              <button
                type="button"
                onClick={() => {
                  haptics.light();
                  onClose();
                  onNavigateToCart();
                }}
                className="flex-1 py-2 px-3 rounded-xl bg-orange-50/80 hover:bg-orange-100 dark:bg-[#241B17] dark:hover:bg-[#30241E] text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ShoppingCart className="w-3.5 h-3.5 text-[#FF5722] dark:text-[#FF8A65]" />
                <span>Cart</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                haptics.light();
                if (onOpenSupport) {
                  onClose();
                  onOpenSupport();
                } else {
                  notify(`Support request opened for Order #${order.id}`);
                }
              }}
              className="flex-1 py-2 px-3 rounded-xl bg-orange-50/80 hover:bg-orange-100 dark:bg-[#241B17] dark:hover:bg-[#30241E] text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Help</span>
            </button>

            <button
              type="button"
              onClick={() => {
                haptics.light();
                onClose();
              }}
              className="py-2 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default OrderDetailsModal;
