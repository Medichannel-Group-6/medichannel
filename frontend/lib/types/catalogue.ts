export type SessionType = "PHYSICAL" | "ONLINE";

export type SessionStatus =
  | "SCHEDULED"
  | "OPEN"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED";

export type NoticeStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";

export type Specialisation = {
  id: number;
  name: string;
  description: string | null;
  active?: boolean;
};

export type Room = {
  id: number;
  code: string;
  name: string;
  floor: string | null;
  active?: boolean;
};

export type PublicDoctor = {
  id: number;
  fullName: string;
  specialisationId: number;
  specialisationName: string;
  qualifications: string;
  fee: number;
  bio: string | null;
  averageRating: number | null;
  ratingCount: number;
  nextSessionDate: string | null;
};

export type Doctor = {
  id: number;
  userId: number;
  fullName: string;
  slmcRegNo: string;
  specialisationId: number;
  specialisationName: string;
  qualifications: string;
  fee: number;
  bio: string | null;
  active: boolean;
  updatedAt: string;
};

export type PublicSession = {
  id: number;
  doctorId: number;
  doctorName: string;
  specialisationName: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  sessionType: SessionType;
  roomName: string | null;
  fee: number;
  status: SessionStatus;
  delayMinutes: number;
  maxPatients: number;
  numbersLeft: number;
  activeCount: number;
  nextEstimatedTime: string | null;
  bookingOpen: boolean;
  bookingClosesAt: string;
};

export type ManagerSession = {
  id: number;
  createdAt: string;
  doctorId: number;
  roomId: number | null;
  sessionDate: string;
  startTime: string;
  endTime: string;
  sessionType: SessionType;
  maxPatients: number;
  minutesPerPatient: number;
  fee: number;
  status: SessionStatus;
  delayMinutes: number;
  lastIssuedNumber: number;
  nowServingNumber: number;
  cancelReason: string | null;
  version: number;
  updatedAt: string;
  doctorName: string;
  specialisationName: string;
  roomName: string | null;
  numbersLeft: number;
  activeCount: number;
  bookingClosesAt: string;
};

export type Notice = {
  id: number;
  title: string;
  body: string;
  status: NoticeStatus;
  publishedAt: string | null;
  updatedAt: string;
};

export type PageResponse<T> = {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};
