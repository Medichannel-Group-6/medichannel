import { Badge, type BadgeProps } from "./Badge";

export type StatusValue =
  | "SCHEDULED"
  | "OPEN"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"
  | "BOOKED"
  | "ARRIVED"
  | "IN_CONSULTATION"
  | "NO_SHOW"
  | "PENDING"
  | "PAID"
  | "ENDED"
  | "APPROVED"
  | "HIDDEN"
  | "DELETED"
  | "DRAFT"
  | "PUBLISHED"
  | "ARCHIVED";

const STATUS_TONES: Record<StatusValue, NonNullable<BadgeProps["tone"]>> = {
  SCHEDULED: "info",
  OPEN: "success",
  IN_PROGRESS: "info",
  COMPLETED: "neutral",
  CANCELLED: "danger",
  BOOKED: "info",
  ARRIVED: "success",
  IN_CONSULTATION: "info",
  NO_SHOW: "warning",
  PENDING: "warning",
  PAID: "success",
  ENDED: "neutral",
  APPROVED: "success",
  HIDDEN: "warning",
  DELETED: "danger",
  DRAFT: "neutral",
  PUBLISHED: "success",
  ARCHIVED: "neutral",
};

export type StatusBadgeProps = {
  status: StatusValue;
  className?: string;
};

/** Shows every domain status with a consistent tone and readable label. */
export function StatusBadge({ status, className = "" }: StatusBadgeProps) {
  return (
    <Badge tone={STATUS_TONES[status]} className={className}>
      {status.replaceAll("_", " ")}
    </Badge>
  );
}
