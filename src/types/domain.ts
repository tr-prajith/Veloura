export type ReservationStatus =
  | "Pending" | "Confirmed" | "Seated" | "Completed" | "Cancelled";

export type BookingType = "tables" | "floor";
export type FoodMode = "restaurant" | "preorder" | "catering";

export type MenuRecord = {
  id: number;
  name: string;
  description: string;
  price: number;
  category: string;
  foodType: string;
  image: string;
  available: boolean;
};

export type SpaceRecord = {
  id: string;
  name: string;
  description: string;
  active: boolean;
  order: number;
  length: number;
  width: number;
  unit: "m" | "ft";
  floorBookingEnabled?: boolean;
  floorBookingBaseFee?: number;
  floorBookingIncludedMinutes?: number;
  floorBookingExtraHourFee?: number;
};

export type TableRecord = {
  id: string;
  name: string;
  spaceId: string;
  area: string;
  capacity: number;
  deposit: number;
  shape: "round" | "square" | "long";
  x: number | null;
  y: number | null;
  rotation: number;
  active: boolean;
};

export type SpecialDate = {
  id: string;
  date: string;
  closed: boolean;
  open?: string;
  close?: string;
  note?: string;
};

export type ReservationRecord = {
  id: string;
  guest: string;
  email: string;
  phone: string;
  date: string;
  time: string;
  guests: number;
  tableId: string;
  tableName: string;
  spaceId: string;
  area: string;
  deposit: number;
  status: ReservationStatus;
  createdAt: string;
  updatedAt: string;

  bookingType?: BookingType;
  tableIds?: string[];
  tableNames?: string[];
  durationMinutes?: number;
  baseReservationFee?: number;
  extraTimeFee?: number;
  eventDetails?: {
    foodMode: FoodMode;
    servingTime?: string;
    cateringNotes?: string;
    requestId?: string;
  };

  manageTokenHash?: string;
  cancelledBy?: "customer" | "admin";
  cancellationReason?: string;
  paymentStatus?:
    | "NotRequired" | "Pending" | "Paid" | "Failed"
    | "Expired" | "RefundPending" | "Refunded";
  preorderPreparedBeforeCancellation?: boolean;
  paymentOrderId?: string;
  paymentId?: string;
  paymentExpiresAt?: string;
  paymentAmount?: number;
  refundOperationId?: string;
  refundClaimedAt?: string;
  refundProviderId?: string;
  preorder?: {
    items: {
      menuId: number;
      name: string;
      quantity: number;
      unitPrice: number;
    }[];
    total: number;
    status: "Received" | "Preparing" | "Ready" | "Served" | "Cancelled";
  };
  history: {
    status: ReservationStatus;
    at: string;
    note?: string;
  }[];
};

export type FloorEventRequest = {
  id: string;
  status: "Pending" | "Approved" | "Rejected";
  spaceId: string;
  spaceName: string;
  date: string;
  time: string;
  durationMinutes: number;
  guests: number;
  guest: string;
  email: string;
  phone: string;
  foodMode: FoodMode;
  servingTime?: string;
  cateringNotes?: string;
  preorderItems: {
    menuId: number;
    name: string;
    quantity: number;
    unitPrice: number;
  }[];
  spaceFee: number;
  foodEstimate: number;
  totalEstimate: number;
  createdAt: string;
  updatedAt: string;
  reservationId?: string;
  adminNote?: string;
};

export type RestaurantSettings = {
  restaurantName: string;
  restaurantAddress?: string;
  contactEmail: string;
  contactPhone: string;
  currency: string;
  timezone: string;
  is24Hours: boolean;
  bookingInterval: number;
  reservationDurationMinutes: number;
  durationOptionsMinutes?: number[];
  extraTimePercentPer30Minutes?: number;
  maxTablesPerReservation?: number;
  minimumNoticeMinutes: number;
  advanceBookingDays: number;
  customerCancellationEnabled: boolean;
  customerCancellationMinutes: number;
  preorderEnabled: boolean;
  preorderPayment: "restaurant" | "online";
  paymentRequired: boolean;
  openingHours: Record<
    string,
    { closed: boolean; open: string; close: string }
  >;
  specialDates: SpecialDate[];
};

export type Database = {
  menu: MenuRecord[];
  spaces: SpaceRecord[];
  tables: TableRecord[];
  reservations: ReservationRecord[];
  floorRequests?: FloorEventRequest[];
  settings: RestaurantSettings;
  otpChallenges?: {
    reference: string;
    email: string;
    hash: string;
    expiresAt: number;
    attempts: number;
  }[];
};