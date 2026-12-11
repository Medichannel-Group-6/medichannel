package lk.lankacare.medichannel.controller;

import java.util.List;
import lk.lankacare.medichannel.dto.catalogue.RoomDto;
import lk.lankacare.medichannel.repository.RoomRepository;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Manager endpoints for viewing clinic rooms. */
@RestController
@RequestMapping("/api/manager/rooms")
@PreAuthorize("hasRole('MANAGER')")
@Validated
public class ManagerRoomController {

    private final RoomRepository roomRepository;

    public ManagerRoomController(RoomRepository roomRepository) {
        this.roomRepository = roomRepository;
    }

    @GetMapping
    public List<RoomDto> list() {
        return roomRepository.findAll().stream()
                .map(RoomDto::from)
                .toList();
    }
}