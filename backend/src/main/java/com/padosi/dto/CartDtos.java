package com.padosi.dto;

import com.padosi.model.CartItemHostStatus;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public final class CartDtos {

    private CartDtos() {}

    public record AddCartItemRequest(
            @NotBlank @Size(min = 1, max = 150) String itemName,
            @NotNull @Min(1) @Max(50) Integer quantity,
            @NotNull @DecimalMin("1.00") BigDecimal unitPrice,
            @Size(max = 160) String notes
    ) {}

    public record UpdateCartItemRequest(
            @Size(min = 1, max = 150) String itemName,
            @NotNull @Min(1) @Max(50) Integer quantity,
            @DecimalMin("1.00") BigDecimal unitPrice,
            @Size(max = 160) String notes
    ) {}

    public record UpdateHostItemStatusRequest(
            @NotNull CartItemHostStatus hostStatus
    ) {}
}
