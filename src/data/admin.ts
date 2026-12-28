export type ReservationStatus = "Confirmed" | "Pending" | "Cancelled";

export type Reservation = {
  id: string;
  guest: string;
  phone: string;
  date: string;
  time: string;
  guests: number;
  table: string;
  area: string;
  deposit: number;
  status: ReservationStatus;
};

export const reservations: Reservation[] = [
  { id: "VR-1048", guest: "Maya Thomas", phone: "+91 98765 32110", date: "25 Sep", time: "7:30 PM", guests: 2, table: "T01", area: "Window", deposit: 300, status: "Confirmed" },
  { id: "VR-1049", guest: "Arjun Menon", phone: "+91 98470 12841", date: "25 Sep", time: "8:00 PM", guests: 6, table: "T08", area: "Garden", deposit: 700, status: "Pending" },
  { id: "VR-1050", guest: "Nisha Rao", phone: "+91 99614 88217", date: "25 Sep", time: "8:30 PM", guests: 4, table: "T04", area: "Main Dining", deposit: 0, status: "Confirmed" },
  { id: "VR-1051", guest: "Daniel Joseph", phone: "+91 98950 44028", date: "26 Sep", time: "7:00 PM", guests: 8, table: "T09", area: "Private", deposit: 1500, status: "Pending" },
  { id: "VR-1052", guest: "Sara Ali", phone: "+91 97455 31092", date: "26 Sep", time: "9:00 PM", guests: 4, table: "T02", area: "Window", deposit: 500, status: "Cancelled" },
];

export const weeklyBookings = [42, 58, 49, 73, 67, 91, 84];
export const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
