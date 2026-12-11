package lk.lankacare.medichannel.repository;

import java.math.BigDecimal;
import java.sql.Date;
import java.sql.Time;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

import org.springframework.stereotype.Repository;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import lk.lankacare.medichannel.dto.report.AppointmentsPerDayDto;
import lk.lankacare.medichannel.dto.report.DoctorCountDto;
import lk.lankacare.medichannel.dto.report.DoctorRatingDto;
import lk.lankacare.medichannel.dto.report.TodaySessionDto;
import lk.lankacare.medichannel.entity.enums.SessionStatus;
import lk.lankacare.medichannel.entity.enums.SessionType;

@Repository
public class ReportRepository {

    @PersistenceContext
    private EntityManager entityManager;

    public List<TodaySessionDto> todaySessions(LocalDate today) {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = entityManager.createNativeQuery("""
                select s.id, d.full_name, s.start_time, s.end_time, s.session_type, r.name, s.status,
                       s.now_serving_number, s.delay_minutes,
                       count(a.id) filter (where a.status = 'BOOKED'),
                       count(a.id) filter (where a.status = 'ARRIVED'),
                       count(a.id) filter (where a.status = 'COMPLETED'),
                       count(a.id) filter (where a.status = 'NO_SHOW'),
                       count(a.id) filter (where a.status = 'CANCELLED')
                from sessions s
                join doctors d on d.id = s.doctor_id
                left join rooms r on r.id = s.room_id
                left join appointments a on a.session_id = s.id
                where s.session_date = :today
                group by s.id, d.full_name, r.name
                order by s.start_time, s.id
                """).setParameter("today", today).getResultList();
        return rows.stream().map(row -> new TodaySessionDto(
                number(row[0]).longValue(), (String) row[1], localTime(row[2]),
                localTime(row[3]), SessionType.valueOf((String) row[4]), (String) row[5],
                SessionStatus.valueOf((String) row[6]), number(row[7]).intValue(), number(row[8]).intValue(),
                number(row[9]).longValue(), number(row[10]).longValue(), number(row[11]).longValue(),
                number(row[12]).longValue(), number(row[13]).longValue())).toList();
    }

    public Object[] todayTotals(LocalDate today) {
        return (Object[]) entityManager.createNativeQuery("""
                select count(*) filter (where s.session_date = :today and a.status <> 'CANCELLED'),
                       count(*) filter (where a.payment_status = 'PAID' and a.status <> 'CANCELLED'
                           and (a.paid_at at time zone 'Asia/Colombo')::date = :today),
                       coalesce(sum(a.paid_amount) filter (
                           where a.payment_status = 'PAID' and a.status <> 'CANCELLED'
                             and (a.paid_at at time zone 'Asia/Colombo')::date = :today), 0)
                from appointments a join sessions s on s.id = a.session_id
                where s.session_date = :today or (a.paid_at at time zone 'Asia/Colombo')::date = :today
                """).setParameter("today", today).getSingleResult();
    }

    public List<AppointmentsPerDayDto> appointmentsPerDay(LocalDate from, LocalDate to) {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = entityManager.createNativeQuery("""
                select s.session_date,
                       count(a.id) filter (where a.status <> 'CANCELLED'),
                       count(a.id) filter (where a.status <> 'CANCELLED' and s.session_type = 'PHYSICAL'),
                       count(a.id) filter (where a.status <> 'CANCELLED' and s.session_type = 'ONLINE')
                from sessions s left join appointments a on a.session_id = s.id
                where s.session_date between :fromDate and :toDate
                group by s.session_date order by s.session_date
                """).setParameter("fromDate", from).setParameter("toDate", to).getResultList();
        return rows.stream().map(row -> new AppointmentsPerDayDto(
                localDate(row[0]), number(row[1]).longValue(), number(row[2]).longValue(),
                number(row[3]).longValue())).toList();
    }

    public Object[] summaryCounts(LocalDate from, LocalDate to) {
        return (Object[]) entityManager.createNativeQuery("""
                select count(*) filter (where s.session_type = 'PHYSICAL'),
                       count(*) filter (where s.session_type = 'ONLINE'),
                       count(*) filter (where a.status = 'NO_SHOW'),
                       count(*) filter (where a.status = 'COMPLETED'),
                       coalesce(sum(a.paid_amount) filter (where a.payment_status = 'PAID'), 0)
                from appointments a join sessions s on s.id = a.session_id
                where s.session_date between :fromDate and :toDate and a.status <> 'CANCELLED'
                """).setParameter("fromDate", from).setParameter("toDate", to).getSingleResult();
    }

    public List<DoctorCountDto> topDoctors(LocalDate from, LocalDate to) {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = entityManager.createNativeQuery("""
                select d.id, d.full_name, count(a.id)
                from appointments a
                join sessions s on s.id = a.session_id
                join doctors d on d.id = s.doctor_id
                where s.session_date between :fromDate and :toDate and a.status = 'COMPLETED'
                group by d.id, d.full_name order by count(a.id) desc, d.full_name, d.id limit 5
                """).setParameter("fromDate", from).setParameter("toDate", to).getResultList();
        return rows.stream().map(row -> new DoctorCountDto(number(row[0]).longValue(),
                (String) row[1], number(row[2]).longValue())).toList();
    }

    public List<DoctorRatingDto> ratings(LocalDate from, LocalDate to) {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = entityManager.createNativeQuery("""
                select d.id, d.full_name, round(avg(f.rating)::numeric, 2), count(f.id)
                from feedback f
                join doctors d on d.id = f.doctor_id
                join appointments a on a.id = f.appointment_id
                join sessions s on s.id = a.session_id
                where s.session_date between :fromDate and :toDate and f.status = 'APPROVED'
                group by d.id, d.full_name order by avg(f.rating) desc, d.full_name, d.id
                """).setParameter("fromDate", from).setParameter("toDate", to).getResultList();
        return rows.stream().map(row -> new DoctorRatingDto(number(row[0]).longValue(), (String) row[1],
                decimal(row[2]), number(row[3]).longValue())).toList();
    }

    private static Number number(Object value) {
        return (Number) value;
    }

    private static BigDecimal decimal(Object value) {
        return value instanceof BigDecimal decimal ? decimal : new BigDecimal(value.toString());
    }

    private static LocalDate localDate(Object value) {
        return value instanceof Date date ? date.toLocalDate() : (LocalDate) value;
    }

    private static LocalTime localTime(Object value) {
        return value instanceof Time time ? time.toLocalTime() : (LocalTime) value;
    }
}
