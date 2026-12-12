export type AddressLabel = 'HOME' | 'WORK' | 'OTHER';

export interface SavedAddress {
  id: string;
  label?: AddressLabel | string | null;
  recipient: string;
  phone: string;
  line1: string;
  line2?: string | null;
  landmark?: string | null;
  city: string;
  state: string;
  postalCode: string;
  latitude?: number | null;
  longitude?: number | null;
  isDefault: boolean;
  distanceKm?: number | null;
  isServiceable?: boolean;
  unserviceableReason?: string | null;
}

export interface DeliverySettings {
  maxRadiusKm: number;
  minOrderPaise: number;
  packagingChargePaise: number;
  deliveryFeePaise: number;
  freeDeliveryThresholdPaise: number;
  defaultPrepMinutes: number;
  onlineOrderingEnabled: boolean;
  busyMode: boolean;
  codEnabled: boolean;
  codMaxPaise: number;
}

export interface MenuOptionItem {
  id: string;
  name: string;
  priceDeltaPaise: number;
  isDefault: boolean;
}

export interface MenuOptionGroup {
  id: string;
  name: string;
  isRequired: boolean;
  minSelect: number;
  maxSelect: number;
  options: MenuOptionItem[];
}

export interface OnlineMenuItem {
  id: string;
  name: string;
  description?: string | null;
  currentPricePaise: number;
  isAvailable: boolean;
  dietaryTags?: string[];
  imageUrl?: string | null;
  optionGroups?: MenuOptionGroup[];
}

export interface OnlineMenuCategory {
  id: string;
  name: string;
  items: OnlineMenuItem[];
}

export interface OnlineCartLine {
  cartKey: string;
  menuItemId: string;
  name: string;
  category: string;
  unitPricePaise: number;
  optionsPaise: number;
  selectedOptionIds: string[];
  selectedOptionLabels: string[];
  specialInstructions?: string;
  quantity: number;
}

export interface OnlineOrderRecord {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  subtotalPaise: number;
  packagingChargePaise: number;
  deliveryFeePaise: number;
  discountPaise: number;
  serviceChargePaise: number;
  gstRateBps: number;
  cgstPaise: number;
  sgstPaise: number;
  taxPaise: number;
  totalPaise: number;
  estimatedDeliveryAt?: string | null;
  deliveryAddress?: {
    label?: string;
    recipient: string;
    phone: string;
    line1: string;
    line2?: string;
    landmark?: string;
    city: string;
    state: string;
    postalCode: string;
  } | null;
  items: {
    id: string;
    itemName: string;
    quantity: number;
    unitPricePaise: number;
    lineTotalPaise: number;
    selectedOptions?: { name: string; priceDeltaPaise: number }[] | null;
    specialInstructions?: string | null;
  }[];
  statusHistory?: { id: string; status: string; note?: string | null; createdAt: string }[];
  deliveryAssignment?: {
    status: string;
    partner: {
      id: string;
      name: string;
      phone: string;
      vehicleType: string;
      vehicleNumber?: string | null;
    };
  } | null;
  invoice?: { invoiceNumber: string; issuedAt: string } | null;
}
