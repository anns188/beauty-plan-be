export type DayOfWeek =
  | "Monday"
  | "Tuesday"
  | "Wednesday"
  | "Thursday"
  | "Friday"
  | "Saturday"
  | "Sunday";

export interface ProviderService {
  name: string;
  price: number;
  currency: "EUR";
  durationMinutes: number;
}

export interface AvailableTimeSlot {
  dayOfWeek: DayOfWeek;
  startTime: string;
}

export interface BeautyProvider {
  id: string;
  name: string;
  services: ProviderService[];
  availableTimeSlots: AvailableTimeSlot[];
}

export const providers: BeautyProvider[] = [
  {
    id: "glow-studio",
    name: "Glow Studio",
    services: [
      { name: "Facial", price: 35, currency: "EUR", durationMinutes: 60 },
      { name: "Eyebrow shaping", price: 12, currency: "EUR", durationMinutes: 30 },
    ],
    availableTimeSlots: [
      { dayOfWeek: "Monday", startTime: "10:00" },
      { dayOfWeek: "Wednesday", startTime: "14:00" },
    ],
  },
  {
    id: "beauty-room",
    name: "Beauty Room",
    services: [
      { name: "Manicure", price: 20, currency: "EUR", durationMinutes: 45 },
      { name: "Pedicure", price: 28, currency: "EUR", durationMinutes: 60 },
    ],
    availableTimeSlots: [
      { dayOfWeek: "Tuesday", startTime: "11:00" },
      { dayOfWeek: "Thursday", startTime: "16:00" },
    ],
  },
  {
    id: "luna-beauty",
    name: "Luna Beauty",
    services: [
      { name: "Lash lift", price: 30, currency: "EUR", durationMinutes: 60 },
      { name: "Makeup application", price: 40, currency: "EUR", durationMinutes: 60 },
    ],
    availableTimeSlots: [
      { dayOfWeek: "Wednesday", startTime: "09:30" },
      { dayOfWeek: "Saturday", startTime: "12:00" },
    ],
  },
  {
    id: "hair-atelier",
    name: "Hair Atelier",
    services: [
      { name: "Haircut and styling", price: 32, currency: "EUR", durationMinutes: 60 },
      { name: "Blow-dry", price: 18, currency: "EUR", durationMinutes: 30 },
    ],
    availableTimeSlots: [
      { dayOfWeek: "Monday", startTime: "13:00" },
      { dayOfWeek: "Friday", startTime: "10:30" },
    ],
  },
];
