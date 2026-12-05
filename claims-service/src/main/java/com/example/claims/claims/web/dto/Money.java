package com.example.claims.claims.web.dto;

import java.math.BigDecimal;

/** Money crosses the API as a 2-decimal string (contract section 1). */
public final class Money {

    /** A positive amount with at most two decimal places. */
    public static final String POSITIVE_PATTERN = "^(?!0+(\\.0+)?$)\\d{1,17}(\\.\\d{1,2})?$";
    public static final String MESSAGE = "must be a positive amount with at most 2 decimal places, e.g. \"1250.00\"";

    private Money() {
    }

    public static String format(BigDecimal amount) {
        return amount == null ? null : amount.setScale(2, java.math.RoundingMode.HALF_UP).toPlainString();
    }

    public static BigDecimal parse(String amount) {
        return new BigDecimal(amount);
    }
}
