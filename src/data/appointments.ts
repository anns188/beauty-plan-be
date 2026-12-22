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

export const appointments: Appointment[] = [];
