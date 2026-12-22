export type AppointmentStatus = "confirmed" | "cancelled";

export interface Appointment {
  id: string;
  providerId: string;
  service: string;
  appointmentDate: string;
  startTime: string;
  endTime: string;
  customerName: string;
  status: AppointmentStatus;
}

export interface AppointmentFilters {
  date?: string;
  providerId?: string;
}

export interface NewAppointment {
  providerId: string;
  service: string;
  appointmentDate: string;
  startTime: string;
  customerName: string;
}
