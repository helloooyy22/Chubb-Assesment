package com.example.claims.claims.domain;

/** The caller acted on an out-of-date version of the claim (HTTP 409). */
public class StaleVersionException extends RuntimeException {
    public StaleVersionException(long expected, long actual) {
        super("Claim was changed by someone else (expected version " + expected + ", current " + actual + "). Reload and retry.");
    }
}
