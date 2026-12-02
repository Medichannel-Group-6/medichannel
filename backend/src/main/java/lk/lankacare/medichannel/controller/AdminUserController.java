package lk.lankacare.medichannel.controller;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import lk.lankacare.medichannel.common.response.PageResponse;
import lk.lankacare.medichannel.dto.admin.AdminUserDto;
import lk.lankacare.medichannel.dto.admin.CreateStaffRequest;
import lk.lankacare.medichannel.dto.admin.CreateStaffResponse;
import lk.lankacare.medichannel.dto.admin.TemporaryPasswordResponse;
import lk.lankacare.medichannel.dto.admin.UpdateStatusRequest;
import lk.lankacare.medichannel.entity.enums.Role;
import lk.lankacare.medichannel.service.AdminUserService;

@RestController
@RequestMapping("/api/admin/users")
@PreAuthorize("hasRole('ADMIN')")
public class AdminUserController {

    private final AdminUserService adminUserService;

    public AdminUserController(AdminUserService adminUserService) {
        this.adminUserService = adminUserService;
    }

    @GetMapping
    public PageResponse<AdminUserDto> search(
            @RequestParam(required = false) @Size(max = 120) String q,
            @RequestParam(required = false) Role role,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return adminUserService.search(role, q, page, size);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CreateStaffResponse create(@Valid @RequestBody CreateStaffRequest request) {
        return adminUserService.createStaff(request);
    }

    @PatchMapping("/{id}/status")
    public AdminUserDto updateStatus(@PathVariable Long id, @Valid @RequestBody UpdateStatusRequest request) {
        return adminUserService.setActive(id, request.active());
    }

    @PostMapping("/{id}/reset-password")
    public TemporaryPasswordResponse resetPassword(@PathVariable Long id) {
        return adminUserService.resetPassword(id);
    }
}
