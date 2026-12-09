package lk.lankacare.medichannel.repository;

import java.time.OffsetDateTime;
import java.util.List;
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

    List<User> findByRoleAndActiveTrueOrderByDisplayNameAsc(Role role);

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

    /**
     * Admin search: q matches the display name (case-insensitive), or the exact email through
     * emailHash (emails are encrypted, so they can only be matched by their hash).
     */
    @Query(value = """
            select u from User u
            where (:role is null or u.role = :role)
              and (cast(:q as String) is null
                   or lower(u.displayName) like lower(concat('%', cast(:q as String), '%'))
                   or u.emailHash = :emailHash)
            order by u.createdAt desc, u.id desc
            """,
            countQuery = """
            select count(u) from User u
            where (:role is null or u.role = :role)
              and (cast(:q as String) is null
                   or lower(u.displayName) like lower(concat('%', cast(:q as String), '%'))
                   or u.emailHash = :emailHash)
            """)
    Page<User> searchByNameOrEmail(@Param("role") Role role, @Param("q") String q,
                                   @Param("emailHash") String emailHash, Pageable pageable);

    @Query("select u.role as role, count(u) as total from User u group by u.role")
    List<RoleCount> countByRole();

    long countByActive(boolean active);

    long countByLockedUntilAfter(OffsetDateTime now);

    interface RoleCount {
        Role getRole();

        long getTotal();
    }
}
