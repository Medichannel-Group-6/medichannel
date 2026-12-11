package lk.lankacare.medichannel.dto.reception;

import java.math.BigDecimal;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import lk.lankacare.medichannel.entity.enums.PaymentMethod;

public record PaymentRequest(
        @NotNull PaymentMethod method,
        @NotNull @DecimalMin(value = "0.00") BigDecimal amount) {
}
