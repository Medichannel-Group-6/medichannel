package lk.lankacare.medichannel.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import lk.lankacare.medichannel.entity.Room;

public interface RoomRepository extends JpaRepository<Room, Long> {

    List<Room> findByActiveTrueOrderByCode();

    boolean existsByCodeIgnoreCase(String code);
}
