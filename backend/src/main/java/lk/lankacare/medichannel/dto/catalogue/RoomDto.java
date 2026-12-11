package lk.lankacare.medichannel.dto.catalogue;

import lk.lankacare.medichannel.entity.Room;

public record RoomDto(
        Long id,
        String code,
        String name,
        String floor,
        boolean active) {

    public static RoomDto from(Room room) {
        return new RoomDto(
                room.getId(),
                room.getCode(),
                room.getName(),
                room.getFloor(),
                room.isActive());
    }
}