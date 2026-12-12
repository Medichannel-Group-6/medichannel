export type SessionType = "PHYSICAL" | "ONLINE";
export type AppointmentStatus =
  | "BOOKED"
  | "ARRIVED"
  | "IN_CONSULTATION"
  | "COMPLETED"
  | "CANCELLED"
  | "NO_SHOW";
export type PaymentStatus = "PENDING" | "PAID" | "REFUNDED";

export type DoctorSummary = {
  id?: number;
  fullName: string;
  specialisation: string;
  qualifications?: string;
  fee?: number;
  bio?: string | null;
};

export type SessionSummary = {
  id: number;
  doctor: DoctorSummary;
  sessionDate: string;
  startTime: string;
  endTime?: string;
  sessionType: SessionType;
  status: string;
  fee: number;
  numbersLeft?: number;
  maxPatients?: number;
  nowServingNumber?: number;
  minutesPerPatient?: number;
  delayMinutes?: number;
  room?: string | null;
};

export type Appointment = {
  id: number;
  sessionId: number;
  appointmentNumber: number;
  bookingRef: string;
  status: AppointmentStatus;
  paymentStatus?: PaymentStatus;
  reason?: string | null;
  session: SessionSummary;
  estimatedTime?: string;
  doctor?: DoctorSummary;
  createdAt?: string;
  canCancel?: boolean;
  canGiveFeedback?: boolean;
  patientsBefore?: number;
};

export type PatientProfile = {
  fullName: string;
  gender: "MALE" | "FEMALE" | "OTHER";
  phone: string;
  email?: string;
  address: string;
};

export type AppointmentWire = {
  id: number;
  bookingRef: string;
  appointmentNumber: number;
  status: AppointmentStatus;
  paymentStatus?: PaymentStatus;
  sessionId: number;
  sessionDate: string;
  startTime: string;
  sessionType: SessionType;
  doctorName: string;
  specialisationName?: string;
  roomName?: string | null;
  fee?: number;
  reason?: string | null;
  createdAt?: string;
  estimatedTime?: string;
  nowServing?: number;
  patientsBefore?: number;
  canCancel?: boolean;
  canGiveFeedback?: boolean;
  sessionStatus?: string;
};

export type PageResponse<T> = {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};

export type Feedback = {
  id: number;
  appointmentId?: number;
  doctorName: string;
  rating: number;
  comment?: string | null;
  status: "PENDING" | "APPROVED" | "HIDDEN" | "DELETED";
  createdAt?: string;
  appointmentRef?: string;
};

export type ReceptionEntry = {
  id: number;
  appointmentNumber: number;
  bookingRef: string;
  status: AppointmentStatus;
  paymentStatus: PaymentStatus;
  paymentMethod?: "CASH" | "CARD" | null;
  paidAmount?: number | null;
  fee: number;
  sessionId: number;
  sessionDate: string;
  patientName: string;
  doctorName: string;
  sessionType: SessionType;
  sessionTime: string;
};
