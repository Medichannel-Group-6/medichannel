package lk.lankacare.medichannel.controller;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import lk.lankacare.medichannel.dto.admin.AdminDashboardDto;
import lk.lankacare.medichannel.service.AdminUserService;

@RestController
@RequestMapping("/api/admin/dashboard")
@PreAuthorize("hasRole('ADMIN')")
public class AdminDashboardController {

    private final AdminUserService adminUserService;

    public AdminDashboardController(AdminUserService adminUserService) {
        this.adminUserService = adminUserService;
    }

    @GetMapping
    public AdminDashboardDto dashboard() {
        return adminUserService.dashboard();
    }
}
