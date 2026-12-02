package lk.lankacare.medichannel.repository;

import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import lk.lankacare.medichannel.entity.User;
import lk.lankacare.medichannel.entity.enums.Role;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmailHash(String emailHash);

    boolean existsByEmailHash(String emailHash);

    boolean existsByRole(Role role);

    /** Admin user list. role and q are optional; q matches the display name (case-insensitive). */
    @Query(value = """
            select u from User u
            where (:role is null or u.role = :role)
              and (cast(:q as String) is null or lower(u.displayName) like lower(concat('%', cast(:q as String), '%')))
            order by u.createdAt desc
            """,
            countQuery = """
            select count(u) from User u
            where (:role is null or u.role = :role)
              and (cast(:q as String) is null or lower(u.displayName) like lower(concat('%', cast(:q as String), '%')))
            """)
    Page<User> search(@Param("role") Role role, @Param("q") String q, Pageable pageable);
}
