export type DiningArea = "All" | "Main Dining" | "Window" | "Garden" | "Private";

export type RestaurantTable = {
  id: string;
  name: string;
  area: Exclude<DiningArea, "All">;
  capacity: number;
  deposit: number;
  shape: "round" | "square" | "long";
  x: number;
  y: number;
  reservedSlots: string[];
};

export const diningAreas: DiningArea[] = [
  "All",
  "Main Dining",
  "Window",
  "Garden",
  "Private",
];

export const restaurantTables: RestaurantTable[] = [
  { id: "t01", name: "T01", area: "Window", capacity: 2, deposit: 300, shape: "round", x: 12, y: 20, reservedSlots: ["19:30"] },
  { id: "t02", name: "T02", area: "Window", capacity: 4, deposit: 500, shape: "round", x: 39, y: 18, reservedSlots: [] },
  { id: "t03", name: "T03", area: "Window", capacity: 2, deposit: 300, shape: "round", x: 70, y: 20, reservedSlots: ["20:30"] },
  { id: "t04", name: "T04", area: "Main Dining", capacity: 4, deposit: 0, shape: "square", x: 16, y: 51, reservedSlots: [] },
  { id: "t05", name: "T05", area: "Main Dining", capacity: 6, deposit: 0, shape: "long", x: 47, y: 49, reservedSlots: ["19:30"] },
  { id: "t06", name: "T06", area: "Main Dining", capacity: 4, deposit: 0, shape: "square", x: 78, y: 51, reservedSlots: [] },
  { id: "t07", name: "T07", area: "Garden", capacity: 4, deposit: 450, shape: "round", x: 18, y: 80, reservedSlots: [] },
  { id: "t08", name: "T08", area: "Garden", capacity: 6, deposit: 700, shape: "round", x: 49, y: 79, reservedSlots: ["18:30"] },
  { id: "t09", name: "T09", area: "Private", capacity: 8, deposit: 1500, shape: "long", x: 78, y: 79, reservedSlots: [] },
];
