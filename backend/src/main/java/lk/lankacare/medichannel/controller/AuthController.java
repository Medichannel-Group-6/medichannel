package lk.lankacare.medichannel.controller;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;
import lk.lankacare.medichannel.dto.auth.AuthUserDto;
import lk.lankacare.medichannel.dto.auth.ChangePasswordRequest;
import lk.lankacare.medichannel.dto.auth.LoginRequest;
import lk.lankacare.medichannel.dto.auth.LoginResponse;
import lk.lankacare.medichannel.dto.auth.RegisterRequest;
import lk.lankacare.medichannel.dto.auth.WsTicketResponse;
import lk.lankacare.medichannel.service.AuthService;

/** register and login are public (SecurityConfig); the rest need a valid token. */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthUserDto register(@Valid @RequestBody RegisterRequest request) {
        return authService.register(request);
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest request) {
        return authService.login(request);
    }

    @GetMapping("/me")
    public AuthUserDto me() {
        return authService.me();
    }

    @PostMapping("/change-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changePassword(@Valid @RequestBody ChangePasswordRequest request) {
        authService.changePassword(request);
    }

    @PostMapping("/ws-ticket")
    public WsTicketResponse wsTicket() {
        return authService.wsTicket();
    }
}
