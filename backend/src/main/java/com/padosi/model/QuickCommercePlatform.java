package com.padosi.model;

import java.math.BigDecimal;
import lombok.Getter;

@Getter
public enum QuickCommercePlatform {
    BLINKIT("Blinkit", new BigDecimal("199.00"), new BigDecimal("25.00"), new BigDecimal("20.00"), new BigDecimal("9.00")),
    ZEPTO("Zepto", new BigDecimal("199.00"), new BigDecimal("25.00"), new BigDecimal("20.00"), new BigDecimal("10.00")),
    INSTAMART("Swiggy Instamart", new BigDecimal("249.00"), new BigDecimal("30.00"), new BigDecimal("20.00"), new BigDecimal("9.00")),
    BIGBASKET_NOW("BigBasket Now", new BigDecimal("299.00"), new BigDecimal("30.00"), new BigDecimal("25.00"), new BigDecimal("6.00"));

    private final String displayName;
    private final BigDecimal defaultMinThreshold;
    private final BigDecimal defaultBaseDeliveryFee;
    private final BigDecimal defaultSmallCartFee;
    private final BigDecimal defaultPlatformFee;

    QuickCommercePlatform(
            String displayName,
            BigDecimal defaultMinThreshold,
            BigDecimal defaultBaseDeliveryFee,
            BigDecimal defaultSmallCartFee,
            BigDecimal defaultPlatformFee
    ) {
        this.displayName = displayName;
        this.defaultMinThreshold = defaultMinThreshold;
        this.defaultBaseDeliveryFee = defaultBaseDeliveryFee;
        this.defaultSmallCartFee = defaultSmallCartFee;
        this.defaultPlatformFee = defaultPlatformFee;
    }
}
