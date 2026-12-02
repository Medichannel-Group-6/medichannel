package lk.lankacare.medichannel.dto.auth;

public record WsTicketResponse(String ticket, long expiresInSeconds) {
}
